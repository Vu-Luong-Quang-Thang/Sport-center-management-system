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
            request.Weeks,
            request.EndDate,
            request.TotalSessions);

        return await CreateBatchInternalAsync(
            request.SportId,
            request.FacilityId,
            request.CoachId.Value,
            request.RoomId,
            request.ClassType,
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

        var (updated, previousSnapshot, newSnapshot, previousCoachId, previousScheduleTime, scheduleChanged, coachChanged) =
            await repository.ExecuteInTransactionAsync(
                async ct =>
                {
                    var target = await repository.GetByIdForUpdateAsync(classId, ct)
                        ?? throw new NotFoundException("Không tìm thấy lớp học.");

                    if (!target.Status)
                        throw new ConflictException("Không thể cập nhật lớp học đã bị hủy.");
                    if (!string.Equals(target.ApprovalStatus, "approved", StringComparison.OrdinalIgnoreCase))
                        throw new ConflictException("Chỉ có thể cập nhật hoặc dời lịch lớp học đã được phê duyệt.");
                    if (target.ScheduleTime <= nowUtc)
                        throw new ConflictException("Không thể cập nhật hoặc dời lịch lớp học đã hoặc đang diễn ra.");
                    if (request.Capacity < target.CurrentEnrolled)
                        throw new ConflictException($"Sĩ số tối đa không được nhỏ hơn số học viên đã đặt ({target.CurrentEnrolled}).");

                    var coachIds = target.CoachId.HasValue
                        ? new[] { target.CoachId.Value, request.CoachId.Value }
                        : new[] { request.CoachId.Value };
                    var facilityIds = target.FacilityId.HasValue
                        ? new[] { target.FacilityId.Value, request.FacilityId }
                        : new[] { request.FacilityId };
                    var resolvedRoomId = request.RoomId is { } rid && rid != Guid.Empty ? rid : (Guid?)null;
                    var roomIds = new List<Guid>(2);
                    if (target.RoomId.HasValue)
                        roomIds.Add(target.RoomId.Value);
                    if (resolvedRoomId.HasValue)
                        roomIds.Add(resolvedRoomId.Value);

                    await repository.AcquireSchedulingLocksAsync(coachIds, facilityIds, roomIds, ct);
                    var (sport, _, _) = await ValidateReferencesAsync(request.SportId, request.FacilityId, request.CoachId.Value, ct);
                    var (resolvedRoomName, normalizedClassType, normalizedLevel) = await ValidateRoomAndClassRulesAsync(
                        sport,
                        request.FacilityId,
                        resolvedRoomId,
                        request.Room,
                        request.ClassType ?? target.ClassType,
                        request.Capacity,
                        request.Level,
                        ct);

                    var conflicts = await EvaluateScheduleConflictsAsync(
                        request.CoachId.Value,
                        request.FacilityId,
                        resolvedRoomId,
                        resolvedRoomName,
                        [(1, scheduleTimeUtc, endsAtUtc)],
                        excludeClassId: classId,
                        ct);

                    if (conflicts.Count > 0)
                        throw BuildScheduleConflictException(conflicts);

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
                        normalizedLevel,
                        resolvedRoomName,
                        resolvedRoomId,
                        normalizedClassType);

                    await repository.SaveChangesAsync(ct);

                    object updatedSnapshot = new
                    {
                        target.SportId,
                        target.FacilityId,
                        target.CoachId,
                        target.RoomId,
                        target.ClassType,
                        target.ClassName,
                        target.ScheduleTime,
                        target.DurationMinutes,
                        target.Capacity,
                        target.Level,
                        target.Room,
                        reason = request.Reason?.Trim()
                    };

                    return (target, prevSnapshot, updatedSnapshot, prevCoach, prevSchedule, hasScheduleChange, hasCoachChange);
                },
                cancellationToken);

        await sideEffects.WriteAuditAsync(
            managerId,
            scheduleChanged ? "class.rescheduled" : "class.updated",
            updated.Id,
            previousSnapshot,
            newSnapshot,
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

        var (cancelled, alreadyCancelled, previousSnapshot, affectedUserIds, coachUserId) =
            await repository.ExecuteInTransactionAsync(
                async ct =>
                {
                    var target = await repository.GetByIdForUpdateAsync(classId, ct)
                        ?? throw new NotFoundException("Không tìm thấy lớp học.");

                    if (!target.Status)
                        return (target, true, (object?)null, (IReadOnlyList<Guid>)[], (Guid?)null);

                    var now = _timeProvider.GetUtcNow();
                    if (target.ScheduleTime <= now)
                        throw new ConflictException("Không thể hủy lớp học đã hoặc đang diễn ra.");

                    var previous = Snapshot(target);
                    var bookings = await repository.GetActiveBookingsForClassAsync(classId, ct);
                    var userIds = new List<Guid>(bookings.Count);

                    foreach (var booking in bookings)
                    {
                        booking.MarkClassCancelled(now);
                        userIds.Add(booking.UserId);
                    }

                    target.CancelClass();
                    await repository.SaveChangesAsync(ct);

                    Guid? resolvedCoachUserId = null;
                    if (target.CoachId.HasValue)
                    {
                        var coach = await referenceReader.GetCoachAsync(target.CoachId.Value, ct);
                        resolvedCoachUserId = coach?.UserId;
                    }

                    return (target, false, (object?)previous, (IReadOnlyList<Guid>)userIds.Distinct().ToArray(), resolvedCoachUserId);
                },
                cancellationToken);

        if (alreadyCancelled)
            return new ClassActionResponse(cancelled.Id, cancelled.ApprovalStatus, false, "Lớp học đã được hủy trước đó.");

        await sideEffects.WriteAuditAsync(
            managerId,
            "class.cancelled",
            cancelled.Id,
            previousSnapshot,
            new { cancelled.Status, cancelled.CurrentEnrolled, cancelledBookings = affectedUserIds.Count },
            cancellationToken);

        if (affectedUserIds.Count > 0)
        {
            await sideEffects.NotifyUsersAsync(
                affectedUserIds,
                managerId,
                "Lớp học đã bị hủy",
                $"Lớp {cancelled.ClassName} lúc {FormatCenterTime(cancelled.ScheduleTime)} đã bị hủy bởi trung tâm.",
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
                $"Lớp {cancelled.ClassName} lúc {FormatCenterTime(cancelled.ScheduleTime)} đã bị hủy.",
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
                    $"Lớp {updated.ClassName} được cập nhật sang {FormatCenterTime(updated.ScheduleTime)}.{reasonSuffix}",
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
                ? $"Lớp {updated.ClassName} được dời từ {FormatCenterTime(previousScheduleTime)} sang {FormatCenterTime(updated.ScheduleTime)}.{reasonSuffix}"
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
