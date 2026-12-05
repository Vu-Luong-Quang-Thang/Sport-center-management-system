using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Enums;

namespace SmartGym.Application.Classes;

public sealed partial class ClassService
{
    public async Task<IReadOnlyList<ClassResponse>> CreateClassesAsync(
        CreateClassRequest request,
        CancellationToken cancellationToken = default)
    {
        var managerId = RequireRole(UserRole.CenterManager);
        ArgumentNullException.ThrowIfNull(request);

        if (!request.CoachId.HasValue || request.CoachId.Value == Guid.Empty)
            throw new ValidationException("Vui lòng chọn huấn luyện viên phụ trách lớp.");

        var previewRequest = BuildPreviewRequest(
            request.ScheduleType,
            request.StartDate,
            request.StartTime,
            request.ScheduleTime,
            request.DurationMinutes,
            request.DaysOfWeek,
            request.EndMode,
            request.Weeks);

        return await CreateBatchInternalAsync(
            request.SportId,
            request.FacilityId,
            request.CoachId.Value,
            request.ClassName,
            request.Capacity,
            request.Level,
            request.Room,
            previewRequest,
            approvalStatus: "approved",
            requireLeadTime24Hours: false,
            actorUserId: managerId,
            cancellationToken);
    }

    public async Task<ClassResponse> UpdateClassAsync(
        Guid classId,
        UpdateClassRequest request,
        CancellationToken cancellationToken = default)
    {
        var managerId = RequireRole(UserRole.CenterManager);
        ArgumentNullException.ThrowIfNull(request);

        if (classId == Guid.Empty)
            throw new ValidationException("ClassId không hợp lệ.");
        if (!request.CoachId.HasValue || request.CoachId.Value == Guid.Empty)
            throw new ValidationException("Vui lòng chọn huấn luyện viên phụ trách lớp.");
        if (request.Capacity <= 0)
            throw new ValidationException("Capacity phải lớn hơn 0.");

        var nowUtc = _timeProvider.GetUtcNow();
        var windowErrors = schedulePolicy.ValidateSingleSessionWindow(
            request.ScheduleTime,
            request.DurationMinutes,
            nowUtc,
            requireLeadTime24Hours: false);
        if (windowErrors.Count > 0)
            throw new ValidationException(string.Join(" ", windowErrors));

        var scheduleTimeUtc = request.ScheduleTime.ToUniversalTime();
        var endsAtUtc = scheduleTimeUtc.AddMinutes(request.DurationMinutes);

        var (updated, previousCoachId, previousScheduleTime, scheduleChanged, coachChanged) =
            await repository.ExecuteInSchedulingTransactionAsync(
                request.CoachId.Value,
                request.FacilityId,
                request.Room,
                async ct =>
                {
                    var target = await repository.GetByIdAsync(classId, ct)
                        ?? throw new NotFoundException("Không tìm thấy lớp học.");

                    if (!target.Status)
                        throw new ConflictException("Không thể cập nhật lớp học đã bị hủy.");
                    if (request.Capacity < target.CurrentEnrolled)
                        throw new ConflictException($"Sĩ số tối đa không được nhỏ hơn số học viên đã đặt ({target.CurrentEnrolled}).");

                    await ValidateReferencesAsync(request.SportId, request.FacilityId, request.CoachId.Value, ct);

                    await EnsureNoScheduleConflictsAsync(
                        request.CoachId.Value,
                        request.FacilityId,
                        request.Room,
                        [(scheduleTimeUtc, endsAtUtc)],
                        excludeClassId: classId,
                        ct);

                    var prevCoach = target.CoachId;
                    var prevSchedule = target.ScheduleTime;
                    var prevSnapshot = Snapshot(target);
                    var hasScheduleChange = target.ScheduleTime != scheduleTimeUtc || target.DurationMinutes != request.DurationMinutes;
                    var hasCoachChange = target.CoachId != request.CoachId.Value;

                    target.UpdateAndReschedule(
                        request.SportId,
                        request.CoachId.Value,
                        request.FacilityId,
                        request.ClassName,
                        scheduleTimeUtc,
                        request.DurationMinutes,
                        request.Capacity,
                        request.Level,
                        request.Room);

                    await repository.SaveChangesAsync(ct);

                    await sideEffects.WriteAuditAsync(
                        managerId,
                        hasScheduleChange ? "class.rescheduled" : "class.updated",
                        target.Id,
                        prevSnapshot,
                        new
                        {
                            target.SportId,
                            target.FacilityId,
                            target.CoachId,
                            target.ClassName,
                            target.ScheduleTime,
                            target.DurationMinutes,
                            target.Capacity,
                            target.Level,
                            target.Room,
                            reason = request.Reason?.Trim()
                        },
                        ct);

                    return (target, prevCoach, prevSchedule, hasScheduleChange, hasCoachChange);
                },
                cancellationToken);

        await SendUpdateNotificationsAsync(
            updated,
            managerId,
            previousCoachId,
            previousScheduleTime,
            scheduleChanged,
            coachChanged,
            request.Reason,
            cancellationToken);

        return (await MapClassesAsync([updated], cancellationToken)).Single();
    }

    public async Task<ClassActionResponse> CancelClassAsync(
        Guid classId,
        CancellationToken cancellationToken = default)
    {
        var managerId = RequireRole(UserRole.CenterManager);
        if (classId == Guid.Empty)
            throw new ValidationException("ClassId không hợp lệ.");

        var precheck = await repository.GetByIdAsync(classId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lớp học.");

        if (!precheck.Status)
            return new ClassActionResponse(precheck.Id, precheck.ApprovalStatus, false, "Lớp học đã được hủy trước đó.");

        var (cancelled, affectedUserIds, coachUserId) = await repository.ExecuteInSchedulingTransactionAsync(
            precheck.CoachId,
            precheck.FacilityId,
            precheck.Room,
            async ct =>
            {
                var target = await repository.GetByIdAsync(classId, ct)
                    ?? throw new NotFoundException("Không tìm thấy lớp học.");

                if (!target.Status)
                    return (target, (IReadOnlyList<Guid>)[], (Guid?)null);

                var previous = Snapshot(target);
                var bookings = await repository.GetActiveBookingsForClassAsync(classId, ct);
                var now = _timeProvider.GetUtcNow();
                var userIds = new List<Guid>(bookings.Count);

                foreach (var booking in bookings)
                {
                    booking.MarkClassCancelled(now);
                    userIds.Add(booking.UserId);
                }

                target.CancelClass();
                await repository.SaveChangesAsync(ct);

                await sideEffects.WriteAuditAsync(
                    managerId,
                    "class.cancelled",
                    target.Id,
                    previous,
                    new { target.Status, target.CurrentEnrolled, cancelledBookings = userIds.Count },
                    ct);

                Guid? resolvedCoachUserId = null;
                if (target.CoachId.HasValue)
                {
                    var coach = await referenceReader.GetCoachAsync(target.CoachId.Value, ct);
                    resolvedCoachUserId = coach?.UserId;
                }

                return (target, (IReadOnlyList<Guid>)userIds.Distinct().ToArray(), resolvedCoachUserId);
            },
            cancellationToken);

        if (affectedUserIds.Count > 0)
        {
            await sideEffects.NotifyUsersAsync(
                affectedUserIds,
                managerId,
                "Lớp học đã bị hủy",
                $"Lớp {cancelled.ClassName} lúc {cancelled.ScheduleTime:yyyy-MM-dd HH:mm} UTC đã bị hủy bởi trung tâm.",
                "booking_event",
                "class",
                cancelled.Id,
                cancellationToken);
        }

        if (coachUserId.HasValue)
        {
            await sideEffects.NotifyUsersAsync(
                [coachUserId.Value],
                managerId,
                "Lớp học phụ trách đã bị hủy",
                $"Lớp {cancelled.ClassName} lúc {cancelled.ScheduleTime:yyyy-MM-dd HH:mm} UTC đã bị hủy.",
                "coach_event",
                "class",
                cancelled.Id,
                cancellationToken);
        }

        return new ClassActionResponse(
            cancelled.Id,
            cancelled.ApprovalStatus,
            cancelled.Status,
            "Đã hủy lớp học thành công.",
            affectedUserIds.Count);
    }

    private async Task SendUpdateNotificationsAsync(
        Domain.Bookings.GroupClass updated,
        Guid managerId,
        Guid? previousCoachId,
        DateTimeOffset previousScheduleTime,
        bool scheduleChanged,
        bool coachChanged,
        string? reason,
        CancellationToken cancellationToken)
    {
        var reasonSuffix = string.IsNullOrWhiteSpace(reason) ? string.Empty : $" Lý do: {reason.Trim()}";

        if (coachChanged && previousCoachId.HasValue)
        {
            var oldCoach = await referenceReader.GetCoachAsync(previousCoachId.Value, cancellationToken);
            if (oldCoach?.UserId is { } oldCoachUserId)
            {
                await sideEffects.NotifyUsersAsync(
                    [oldCoachUserId],
                    managerId,
                    "Thay đổi phân công lớp học",
                    $"Bạn không còn phụ trách lớp {updated.ClassName}.{reasonSuffix}",
                    "coach_event",
                    "class",
                    updated.Id,
                    cancellationToken);
            }
        }

        if (updated.CoachId.HasValue)
        {
            var newCoach = await referenceReader.GetCoachAsync(updated.CoachId.Value, cancellationToken);
            if (newCoach?.UserId is { } newCoachUserId)
            {
                await sideEffects.NotifyUsersAsync(
                    [newCoachUserId],
                    managerId,
                    "Lịch lớp học đã được cập nhật",
                    $"Lớp {updated.ClassName} được cập nhật sang {updated.ScheduleTime:yyyy-MM-dd HH:mm} UTC.{reasonSuffix}",
                    "coach_event",
                    "class",
                    updated.Id,
                    cancellationToken);
            }
        }

        var memberIds = await repository.GetActiveBookedUserIdsAsync(updated.Id, cancellationToken);
        if (memberIds.Count > 0)
        {
            var message = scheduleChanged
                ? $"Lớp {updated.ClassName} được dời từ {previousScheduleTime:yyyy-MM-dd HH:mm} UTC sang {updated.ScheduleTime:yyyy-MM-dd HH:mm} UTC.{reasonSuffix}"
                : $"Thông tin lớp {updated.ClassName} đã được cập nhật.{reasonSuffix}";

            await sideEffects.NotifyUsersAsync(
                memberIds,
                managerId,
                "Cập nhật lịch lớp học",
                message,
                "booking_event",
                "class",
                updated.Id,
                cancellationToken);
        }
    }
}
