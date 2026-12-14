using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Enums;

namespace SmartGym.Application.Classes;

public sealed partial class ClassService
{
    public async Task<IReadOnlyList<ClassResponse>> ProposeClassesAsync(
        CreateClassProposalRequest request,
        CancellationToken cancellationToken = default)
    {
        var coachUserId = RequireRole(UserRole.Coach);
        ArgumentNullException.ThrowIfNull(request);

        var coach = await referenceReader.GetCoachByUserIdAsync(coachUserId, cancellationToken)
            ?? throw new NotFoundException("Tài khoản Coach chưa có hồ sơ huấn luyện viên.");
        if (!coach.IsActive)
            throw new ConflictException("Hồ sơ huấn luyện viên hiện đang bị khóa.");
        if (!coach.FacilityId.HasValue || coach.FacilityId.Value == Guid.Empty)
            throw new ConflictException("Tài khoản huấn luyện viên chưa được gán cơ sở trực thuộc. Vui lòng liên hệ Quản lý trung tâm.");
        if (request.FacilityId != Guid.Empty && request.FacilityId != coach.FacilityId.Value)
            throw new ForbiddenException("Huấn luyện viên chỉ được đề xuất mở lớp tại cơ sở mình trực thuộc.");

        var effectiveFacilityId = coach.FacilityId.Value;

        var previewRequest = BuildPreviewRequest(
            request.ScheduleType,
            request.StartDate,
            request.StartTime,
            request.ScheduleTime,
            request.DurationMinutes,
            request.DaysOfWeek,
            request.EndMode,
            request.Weeks,
            request.EndDate,
            request.TotalSessions);

        return await CreateBatchInternalAsync(
            request.SportId,
            effectiveFacilityId,
            coach.Id,
            request.RoomId,
            request.ClassType,
            request.ClassName,
            request.Capacity,
            request.Level,
            request.Room,
            previewRequest,
            approvalStatus: "pending",
            requireLeadTime24Hours: true,
            actorUserId: coachUserId,
            cancellationToken);
    }

    public async Task<IReadOnlyList<ClassResponse>> GetMyProposalsAsync(
        string? approvalStatus = null,
        CancellationToken cancellationToken = default)
    {
        var coachUserId = RequireRole(UserRole.Coach);
        var coach = await referenceReader.GetCoachByUserIdAsync(coachUserId, cancellationToken);
        if (coach is null)
            return [];

        var classes = await repository.GetByCoachIdAsync(coach.Id, approvalStatus, cancellationToken);
        return await MapClassesAsync(classes, cancellationToken);
    }

    public async Task<IReadOnlyList<ClassResponse>> GetPendingProposalsAsync(CancellationToken cancellationToken = default)
    {
        RequireRole(UserRole.CenterManager);
        var pending = await repository.QueryClassesAsync(
            new ClassQueryFilter { ApprovalStatus = "pending" },
            onlyActiveApprovedFuture: false,
            cancellationToken);

        return await MapClassesAsync(pending, cancellationToken);
    }

    public async Task<ClassActionResponse> WithdrawProposalAsync(
        Guid classId,
        CancellationToken cancellationToken = default)
    {
        var coachUserId = RequireRole(UserRole.Coach);
        if (classId == Guid.Empty)
            throw new ValidationException("ClassId không hợp lệ.");

        var coach = await referenceReader.GetCoachByUserIdAsync(coachUserId, cancellationToken)
            ?? throw new NotFoundException("Tài khoản Coach chưa có hồ sơ huấn luyện viên.");

        var previousSnapshot = await repository.ExecuteInTransactionAsync(
            async ct =>
            {
                var target = await repository.GetByIdForUpdateAsync(classId, ct)
                    ?? throw new NotFoundException("Không tìm thấy đề xuất lớp học.");

                if (target.CoachId != coach.Id)
                    throw new ForbiddenException("Bạn không có quyền thu hồi đề xuất lớp của huấn luyện viên khác.");

                if (!string.Equals(target.ApprovalStatus, "pending", StringComparison.OrdinalIgnoreCase))
                    throw new ConflictException("Chỉ có thể thu hồi đề xuất khi đang ở trạng thái chờ duyệt.");

                var snapshot = Snapshot(target);
                await repository.RemoveAsync(target, ct);
                return snapshot;
            },
            cancellationToken);

        await sideEffects.WriteAuditAsync(
            coachUserId,
            "class.proposal_withdrawn",
            classId,
            previousSnapshot,
            new { withdrawn = true },
            cancellationToken);

        return new ClassActionResponse(classId, "withdrawn", false, "Đã thu hồi đề xuất mở lớp thành công.");
    }

    public async Task<ClassActionResponse> ApproveClassAsync(
        Guid classId,
        CancellationToken cancellationToken = default)
    {
        var managerId = RequireRole(UserRole.CenterManager);
        if (classId == Guid.Empty)
            throw new ValidationException("ClassId không hợp lệ.");

        var (approvedClass, previousSnapshot, coachUserId) = await repository.ExecuteInTransactionAsync(
            async ct =>
            {
                var target = await repository.GetByIdForUpdateAsync(classId, ct)
                    ?? throw new NotFoundException("Không tìm thấy đề xuất lớp học.");

                if (!target.Status || !string.Equals(target.ApprovalStatus, "pending", StringComparison.OrdinalIgnoreCase))
                    throw new ConflictException("Đề xuất lớp học không còn ở trạng thái chờ duyệt.");

                var nowUtc = _timeProvider.GetUtcNow();
                if (target.ScheduleTime <= nowUtc)
                    throw new ConflictException("Không thể duyệt lớp học có thời gian bắt đầu đã trôi qua.");

                if (!target.SportId.HasValue || !target.FacilityId.HasValue || !target.CoachId.HasValue)
                    throw new ValidationException("Đề xuất lớp thiếu thông tin bộ môn, cơ sở hoặc huấn luyện viên.");

                var lockRoomIds = target.RoomId.HasValue ? new[] { target.RoomId.Value } : Array.Empty<Guid>();
                await repository.AcquireSchedulingLocksAsync([target.CoachId.Value], [target.FacilityId.Value], lockRoomIds, ct);

                var (sport, _, coach) = await ValidateReferencesAsync(
                    target.SportId.Value,
                    target.FacilityId.Value,
                    target.CoachId.Value,
                    ct);

                var (resolvedRoomName, _, _) = await ValidateRoomAndClassRulesAsync(
                    sport,
                    target.FacilityId.Value,
                    target.RoomId,
                    target.Room,
                    target.ClassType,
                    target.Capacity,
                    target.Level,
                    ct);

                var conflicts = await EvaluateScheduleConflictsAsync(
                    target.CoachId.Value,
                    target.FacilityId.Value,
                    target.RoomId,
                    resolvedRoomName,
                    [(1, target.ScheduleTime, target.EndsAt)],
                    excludeClassId: target.Id,
                    ct);

                if (conflicts.Count > 0)
                    throw BuildScheduleConflictException(conflicts);

                var previous = Snapshot(target);
                target.Approve(nowUtc);
                await repository.SaveChangesAsync(ct);

                return (target, previous, coach.UserId);
            },
            cancellationToken);

        await sideEffects.WriteAuditAsync(
            managerId,
            "class.approved",
            approvedClass.Id,
            previousSnapshot,
            Snapshot(approvedClass),
            cancellationToken);

        if (coachUserId.HasValue)
        {
            await sideEffects.NotifyUsersAsync(
                [coachUserId.Value],
                managerId,
                "Đề xuất lớp học đã được duyệt",
                $"Lớp {approvedClass.ClassName} lúc {FormatCenterTime(approvedClass.ScheduleTime)} đã được phê duyệt.",
                "class_event",
                "class",
                approvedClass.Id,
                cancellationToken);
        }

        return new ClassActionResponse(approvedClass.Id, approvedClass.ApprovalStatus, approvedClass.Status, "Đã phê duyệt lớp học.");
    }

    public async Task<ClassActionResponse> RejectClassAsync(
        Guid classId,
        RejectClassProposalRequest request,
        CancellationToken cancellationToken = default)
    {
        var managerId = RequireRole(UserRole.CenterManager);
        ArgumentNullException.ThrowIfNull(request);

        if (classId == Guid.Empty)
            throw new ValidationException("ClassId không hợp lệ.");

        var reason = request.Reason?.Trim();
        if (string.IsNullOrWhiteSpace(reason))
            throw new ValidationException("Vui lòng nhập lý do từ chối đề xuất.");

        var (rejectedClass, previousSnapshot) = await repository.ExecuteInTransactionAsync(
            async ct =>
            {
                var target = await repository.GetByIdForUpdateAsync(classId, ct)
                    ?? throw new NotFoundException("Không tìm thấy đề xuất lớp học.");

                if (!string.Equals(target.ApprovalStatus, "pending", StringComparison.OrdinalIgnoreCase))
                    throw new ConflictException("Đề xuất lớp học không còn ở trạng thái chờ duyệt.");

                var previous = Snapshot(target);
                target.Reject();
                await repository.SaveChangesAsync(ct);
                return (target, previous);
            },
            cancellationToken);

        await sideEffects.WriteAuditAsync(
            managerId,
            "class.rejected",
            rejectedClass.Id,
            previousSnapshot,
            new { rejectedClass.ApprovalStatus, rejectedClass.Status, reason },
            cancellationToken);

        if (rejectedClass.CoachId.HasValue)
        {
            var coach = await referenceReader.GetCoachAsync(rejectedClass.CoachId.Value, cancellationToken);
            if (coach?.UserId is { } coachUserId)
            {
                await sideEffects.NotifyUsersAsync(
                    [coachUserId],
                    managerId,
                    "Đề xuất lớp học bị từ chối",
                    $"Đề xuất lớp {rejectedClass.ClassName} lúc {FormatCenterTime(rejectedClass.ScheduleTime)} đã bị từ chối. Lý do: {reason}",
                    "class_event",
                    "class",
                    rejectedClass.Id,
                    cancellationToken);
            }
        }

        return new ClassActionResponse(rejectedClass.Id, rejectedClass.ApprovalStatus, rejectedClass.Status, "Đã từ chối đề xuất lớp học.");
    }
}
