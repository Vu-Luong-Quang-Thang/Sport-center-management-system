using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Bookings;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Enums;

namespace SmartGym.Application.Classes;

public sealed partial class ClassService(
    IClassSchedulingRepository repository,
    ISchedulingReferenceReader referenceReader,
    IClassNotificationAndAuditWriter sideEffects,
    ICurrentUserService currentUser,
    ClassSchedulePolicy schedulePolicy,
    TimeProvider? timeProvider = null) : IClassService
{
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);
    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;

    public SchedulePreviewResult PreviewSchedule(SchedulePreviewRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var requireLeadTime = !IsCenterManager();
        return schedulePolicy.Preview(request, _timeProvider.GetUtcNow(), requireLeadTime);
    }

    public async Task<IReadOnlyList<ClassResponse>> GetClassesAsync(
        ClassQueryFilter filter,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(filter);

        var effectiveFilter = IsCenterManager()
            ? filter
            : filter with
            {
                Status = true,
                ApprovalStatus = "approved"
            };

        var classes = await repository.QueryClassesAsync(
            effectiveFilter,
            onlyActiveApprovedFuture: false,
            cancellationToken);

        return await MapClassesAsync(classes, cancellationToken);
    }

    public async Task<IReadOnlyList<ClassResponse>> GetAvailableClassesAsync(
        ClassQueryFilter filter,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(filter);
        var classes = await repository.QueryClassesAsync(
            filter,
            onlyActiveApprovedFuture: true,
            cancellationToken);

        return await MapClassesAsync(classes, cancellationToken);
    }

    public async Task<ClassDetailResponse?> GetClassDetailAsync(
        Guid classId,
        CancellationToken cancellationToken = default)
    {
        if (classId == Guid.Empty)
            throw new ValidationException("ClassId không hợp lệ.");

        var groupClass = await repository.GetByIdAsync(classId, cancellationToken);
        if (groupClass is null)
            return null;

        var isManager = IsCenterManager();
        var isReceptionist = IsReceptionist();
        var isAssignedCoach = false;

        if (IsCoach() && currentUser.UserId.HasValue && groupClass.CoachId.HasValue)
        {
            var callerCoach = await referenceReader.GetCoachByUserIdAsync(currentUser.UserId.Value, cancellationToken);
            isAssignedCoach = callerCoach is not null && callerCoach.Id == groupClass.CoachId.Value;
        }

        var isApproved = string.Equals(groupClass.ApprovalStatus, "approved", StringComparison.OrdinalIgnoreCase);
        if (!isManager && !isAssignedCoach)
        {
            if (!isApproved)
                return null;
            if (!groupClass.Status && !isReceptionist)
                return null;
        }

        var canViewRoster = isManager || isReceptionist || isAssignedCoach;
        var mapped = (await MapClassesAsync([groupClass], cancellationToken)).Single();
        var enrolledMembers = canViewRoster
            ? await referenceReader.GetEnrolledMembersAsync(classId, cancellationToken)
            : [];

        return new ClassDetailResponse(
            mapped.Id,
            mapped.SportId,
            mapped.SportName,
            mapped.FacilityId,
            mapped.FacilityName,
            mapped.CoachId,
            mapped.CoachName,
            mapped.ClassName,
            mapped.ScheduleTime,
            mapped.EndsAt,
            mapped.DurationMinutes,
            mapped.Capacity,
            mapped.CurrentEnrolled,
            mapped.AvailableSpots,
            mapped.Status,
            mapped.ApprovalStatus,
            mapped.Level,
            mapped.Room,
            mapped.CreatedAt,
            enrolledMembers,
            mapped.RoomId,
            mapped.ClassType);
    }

    public async Task<RoomAvailabilityResponse> GetRoomAvailabilityAsync(
        Guid facilityId,
        Guid roomId,
        DateOnly date,
        Guid? coachId = null,
        CancellationToken cancellationToken = default)
    {
        if (facilityId == Guid.Empty)
            throw new ValidationException("FacilityId không hợp lệ.");
        if (roomId == Guid.Empty)
            throw new ValidationException("RoomId không hợp lệ.");

        var room = await referenceReader.GetRoomAsync(roomId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy phòng tập.");
        if (room.FacilityId != facilityId)
            throw new ValidationException("Phòng tập không thuộc cơ sở đã chọn.");

        var dayStartLocal = new DateTimeOffset(date.ToDateTime(new TimeOnly(6, 0)), VietnamOffset);
        var dayEndLocal = new DateTimeOffset(date.ToDateTime(new TimeOnly(22, 0)), VietnamOffset);
        var fromUtc = dayStartLocal.ToUniversalTime().AddHours(-4);
        var toUtc = dayEndLocal.ToUniversalTime().AddHours(4);

        var existingClasses = await repository.GetApprovedActiveClassesInRangeAsync(
            fromUtc,
            toUtc,
            coachId,
            facilityId,
            excludeClassId: null,
            cancellationToken);

        var busySlots = new List<BusyTimeSlotResponse>();
        foreach (var existing in existingClasses)
        {
            var localStart = existing.ScheduleTime.ToOffset(VietnamOffset);
            var localEnd = existing.EndsAt.ToOffset(VietnamOffset);
            if (!Overlaps(localStart, localEnd, dayStartLocal, dayEndLocal))
                continue;

            var isRoomBusy = existing.RoomId == roomId
                || (existing.FacilityId == facilityId && RoomsConflict(room.Name, existing.Room));
            var isCoachBusy = coachId.HasValue && existing.CoachId == coachId.Value;

            if (!isRoomBusy && !isCoachBusy)
                continue;

            var source = isRoomBusy && isCoachBusy ? "both" : isRoomBusy ? "room" : "coach";
            busySlots.Add(new BusyTimeSlotResponse(
                existing.Id,
                existing.ClassName,
                source,
                existing.ScheduleTime,
                existing.EndsAt,
                localStart.ToString("HH:mm"),
                localEnd.ToString("HH:mm")));
        }

        var orderedBusy = busySlots.OrderBy(s => s.StartAt).ToArray();
        var freeSlots = ComputeFreeSlots(dayStartLocal, dayEndLocal, orderedBusy);

        return new RoomAvailabilityResponse(
            facilityId,
            room.Id,
            room.Name,
            room.MaxCapacity,
            date,
            orderedBusy,
            freeSlots);
    }

    private static IReadOnlyList<FreeTimeSlotResponse> ComputeFreeSlots(
        DateTimeOffset dayStartLocal,
        DateTimeOffset dayEndLocal,
        IReadOnlyList<BusyTimeSlotResponse> orderedBusy)
    {
        var free = new List<FreeTimeSlotResponse>();
        var cursor = dayStartLocal;

        foreach (var slot in orderedBusy)
        {
            var s = slot.StartAt.ToOffset(VietnamOffset);
            var e = slot.EndAt.ToOffset(VietnamOffset);
            if (s < dayStartLocal) s = dayStartLocal;
            if (e > dayEndLocal) e = dayEndLocal;

            if (s > cursor)
            {
                var mins = (int)(s - cursor).TotalMinutes;
                if (mins >= ClassSchedulePolicy.MinDurationMinutes)
                {
                    free.Add(new FreeTimeSlotResponse(cursor.ToString("HH:mm"), s.ToString("HH:mm"), mins));
                }
            }
            if (e > cursor)
                cursor = e;
        }

        if (cursor < dayEndLocal)
        {
            var mins = (int)(dayEndLocal - cursor).TotalMinutes;
            if (mins >= ClassSchedulePolicy.MinDurationMinutes)
            {
                free.Add(new FreeTimeSlotResponse(cursor.ToString("HH:mm"), dayEndLocal.ToString("HH:mm"), mins));
            }
        }

        return free;
    }

    private async Task<IReadOnlyList<ClassResponse>> CreateBatchInternalAsync(
        Guid sportId,
        Guid facilityId,
        Guid coachId,
        string className,
        int capacity,
        string? level,
        string? room,
        SchedulePreviewRequest previewRequest,
        string approvalStatus,
        bool requireLeadTime24Hours,
        Guid actorUserId,
        CancellationToken cancellationToken,
        Guid? roomId = null,
        string? classType = null)
    {
        if (capacity <= 0)
            throw new ValidationException("Capacity phải lớn hơn 0.");

        var nowUtc = _timeProvider.GetUtcNow();
        var preview = schedulePolicy.Preview(previewRequest, nowUtc, requireLeadTime24Hours);
        if (!preview.IsValid || preview.Sessions.Count == 0)
            throw new ValidationException(string.Join(" ", preview.Errors));

        var sessionWindows = preview.Sessions
            .Select(s => (StartUtc: s.StartAt.ToUniversalTime(), EndUtc: s.EndAt.ToUniversalTime()))
            .ToArray();

        var (createdClasses, coachUserId) = await repository.ExecuteInTransactionAsync(
            async ct =>
            {
                await repository.AcquireSchedulingLocksAsync([coachId], [facilityId], ct);
                var (sport, _, coach) = await ValidateReferencesAsync(sportId, facilityId, coachId, ct);

                var resolvedRoomName = room;
                if (roomId.HasValue && roomId.Value != Guid.Empty)
                {
                    var roomRef = await ValidateRoomForClassAsync(roomId.Value, facilityId, sport, capacity, ct);
                    resolvedRoomName = roomRef.Name;
                }

                await EnsureNoScheduleConflictsAsync(
                    coachId,
                    facilityId,
                    resolvedRoomName,
                    sessionWindows,
                    excludeClassId: null,
                    ct,
                    roomId);

                var createdAtUtc = _timeProvider.GetUtcNow();
                var seriesId = sessionWindows.Length > 1 ? Guid.NewGuid() : (Guid?)null;
                var entities = sessionWindows
                    .Select((w, idx) => GroupClass.CreateScheduled(
                        sportId,
                        coachId,
                        facilityId,
                        className,
                        w.StartUtc,
                        previewRequest.DurationMinutes,
                        capacity,
                        approvalStatus,
                        level,
                        resolvedRoomName,
                        createdAtUtc,
                        roomId: roomId is { } rid && rid != Guid.Empty ? rid : null,
                        seriesId: seriesId,
                        sessionNumber: seriesId.HasValue ? idx + 1 : null,
                        classType: classType))
                    .ToList();

                await repository.AddRangeAsync(entities, ct);
                return ((IReadOnlyList<GroupClass>)entities, coach.UserId);
            },
            cancellationToken);

        await sideEffects.WriteAuditAsync(
            actorUserId,
            approvalStatus == "pending" ? "class.proposed" : "class.created",
            createdClasses[0].Id,
            null,
            new
            {
                count = createdClasses.Count,
                classIds = createdClasses.Select(e => e.Id).ToArray(),
                sportId,
                facilityId,
                coachId,
                approvalStatus,
                room = createdClasses[0].Room,
                level = createdClasses[0].Level
            },
            cancellationToken);

        if (approvalStatus == "pending")
        {
            await sideEffects.NotifyRoleAsync(
                RoleNames.CenterManager,
                actorUserId,
                "Có đề xuất lớp học mới cần duyệt",
                $"HLV đã đề xuất lớp {createdClasses[0].ClassName} ({createdClasses.Count} buổi), bắt đầu lúc {FormatCenterTime(createdClasses[0].ScheduleTime)}.",
                "class_event",
                "class",
                createdClasses[0].Id,
                cancellationToken);
        }
        else if (coachUserId.HasValue)
        {
            await sideEffects.NotifyUsersAsync(
                [coachUserId.Value],
                actorUserId,
                "Bạn được phân công lớp học mới",
                $"Bạn được phân công lớp {createdClasses[0].ClassName} ({createdClasses.Count} buổi), bắt đầu lúc {FormatCenterTime(createdClasses[0].ScheduleTime)}.",
                "coach_event",
                "class",
                createdClasses[0].Id,
                cancellationToken);
        }

        return await MapClassesAsync(createdClasses, cancellationToken);
    }

    private async Task<(SportReference Sport, FacilityReference Facility, CoachReference Coach)> ValidateReferencesAsync(
        Guid sportId,
        Guid facilityId,
        Guid coachId,
        CancellationToken cancellationToken)
    {
        if (sportId == Guid.Empty)
            throw new ValidationException("SportId là bắt buộc.");
        if (facilityId == Guid.Empty)
            throw new ValidationException("FacilityId là bắt buộc.");
        if (coachId == Guid.Empty)
            throw new ValidationException("CoachId là bắt buộc.");

        var sport = await referenceReader.GetSportAsync(sportId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ môn thể thao.");
        if (!sport.IsActive)
            throw new ConflictException($"Bộ môn '{sport.Name}' hiện đang ngừng hoạt động.");

        var facility = await referenceReader.GetFacilityAsync(facilityId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở tập luyện.");
        if (!facility.IsActive)
            throw new ConflictException($"Cơ sở '{facility.Name}' hiện đang ngừng hoạt động.");

        var coach = await referenceReader.GetCoachAsync(coachId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy huấn luyện viên.");
        if (!coach.IsActive)
            throw new ConflictException($"Huấn luyện viên '{coach.FullName}' hiện đang ngừng hoạt động.");
        if (coach.FacilityId.HasValue && coach.FacilityId.Value != facilityId)
            throw new ValidationException($"Huấn luyện viên '{coach.FullName}' không trực thuộc cơ sở '{facility.Name}'.");

        var isQualified = await referenceReader.HasCoachSportSpecializationAsync(coachId, sportId, cancellationToken);
        if (!isQualified)
            throw new ValidationException($"Huấn luyện viên '{coach.FullName}' chưa được phân công chuyên môn cho bộ môn '{sport.Name}'.");

        return (sport, facility, coach);
    }

    private async Task<RoomReference> ValidateRoomForClassAsync(
        Guid roomId,
        Guid facilityId,
        SportReference sport,
        int capacity,
        CancellationToken cancellationToken)
    {
        var room = await referenceReader.GetRoomAsync(roomId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy phòng tập đã chọn.");

        if (!room.IsActive)
            throw new ConflictException($"Phòng tập '{room.Name}' hiện đang ngừng hoạt động.");
        if (room.FacilityId != facilityId)
            throw new ValidationException($"Phòng tập '{room.Name}' không thuộc cơ sở đã chọn.");
        if (capacity > room.MaxCapacity)
            throw new ValidationException($"Sĩ số tối đa của lớp ({capacity} người) không được vượt quá sức chứa của phòng '{room.Name}' ({room.MaxCapacity} người).");
        if (room.SportIds.Count > 0 && !room.SportIds.Contains(sport.Id))
            throw new ValidationException($"Phòng tập '{room.Name}' không hỗ trợ bộ môn '{sport.Name}'. Vui lòng chọn phòng phù hợp.");

        return room;
    }

    private async Task EnsureNoScheduleConflictsAsync(
        Guid coachId,
        Guid facilityId,
        string? room,
        IReadOnlyList<(DateTimeOffset StartUtc, DateTimeOffset EndUtc)> targetWindows,
        Guid? excludeClassId,
        CancellationToken cancellationToken,
        Guid? roomId = null)
    {
        var minStart = targetWindows.Min(w => w.StartUtc).AddDays(-1);
        var maxEnd = targetWindows.Max(w => w.EndUtc);

        var existingClasses = await repository.GetApprovedActiveClassesInRangeAsync(
            minStart,
            maxEnd,
            coachId,
            facilityId,
            excludeClassId,
            cancellationToken);

        foreach (var (startUtc, endUtc) in targetWindows)
        {
            foreach (var existing in existingClasses)
            {
                if (!Overlaps(startUtc, endUtc, existing.ScheduleTime, existing.EndsAt))
                    continue;

                if (existing.CoachId == coachId)
                {
                    throw new ConflictException(
                        $"Huấn luyện viên đã có lớp '{existing.ClassName}' trùng khung giờ ({FormatCenterTime(existing.ScheduleTime)}).");
                }

                var sameRoom = (roomId.HasValue && existing.RoomId.HasValue && roomId.Value == existing.RoomId.Value)
                    || (existing.FacilityId == facilityId && RoomsConflict(room, existing.Room));

                if (sameRoom)
                {
                    var roomLabel = string.IsNullOrWhiteSpace(room) ? "cơ sở này" : $"phòng '{room.Trim()}'";
                    throw new ConflictException(
                        $"Trùng lịch tại {roomLabel}: lớp '{existing.ClassName}' đang diễn ra lúc {FormatCenterTime(existing.ScheduleTime)}.");
                }
            }
        }
    }

    private async Task<IReadOnlyList<ClassResponse>> MapClassesAsync(
        IReadOnlyList<GroupClass> classes,
        CancellationToken cancellationToken)
    {
        if (classes.Count == 0)
            return [];

        var sportIds = classes.Where(c => c.SportId.HasValue).Select(c => c.SportId!.Value).Distinct().ToArray();
        var facilityIds = classes.Where(c => c.FacilityId.HasValue).Select(c => c.FacilityId!.Value).Distinct().ToArray();
        var coachIds = classes.Where(c => c.CoachId.HasValue).Select(c => c.CoachId!.Value).Distinct().ToArray();

        var sportNames = await referenceReader.GetSportNamesAsync(sportIds, cancellationToken);
        var facilityNames = await referenceReader.GetFacilityNamesAsync(facilityIds, cancellationToken);
        var coachNames = await referenceReader.GetCoachNamesAsync(coachIds, cancellationToken);

        return classes.Select(c => new ClassResponse(
            c.Id,
            c.SportId,
            c.SportId.HasValue && sportNames.TryGetValue(c.SportId.Value, out var sName) ? sName : null,
            c.FacilityId,
            c.FacilityId.HasValue && facilityNames.TryGetValue(c.FacilityId.Value, out var fName) ? fName : null,
            c.CoachId,
            c.CoachId.HasValue && coachNames.TryGetValue(c.CoachId.Value, out var cName) ? cName : null,
            c.ClassName,
            c.ScheduleTime,
            c.EndsAt,
            c.DurationMinutes,
            c.Capacity,
            c.CurrentEnrolled,
            Math.Max(0, c.Capacity - c.CurrentEnrolled),
            c.Status,
            c.ApprovalStatus,
            c.Level,
            c.Room,
            c.CreatedAt,
            c.RoomId,
            c.ClassType)).ToArray();
    }

    private static SchedulePreviewRequest BuildPreviewRequest(
        string? scheduleType,
        DateOnly? startDate,
        TimeOnly? startTime,
        DateTimeOffset? scheduleTime,
        int durationMinutes,
        IReadOnlyCollection<DayOfWeek>? daysOfWeek,
        string? endMode,
        int? weeks,
        DateOnly? endDate = null,
        int? totalSessions = null)
    {
        DateOnly resolvedDate;
        TimeOnly resolvedTime;

        if (startDate.HasValue && startTime.HasValue)
        {
            resolvedDate = startDate.Value;
            resolvedTime = startTime.Value;
        }
        else if (scheduleTime.HasValue)
        {
            (resolvedDate, resolvedTime) = ClassSchedulePolicy.ToCenterDateAndTime(scheduleTime.Value);
        }
        else
        {
            resolvedDate = default;
            resolvedTime = default;
        }

        var resolvedType = string.IsNullOrWhiteSpace(scheduleType)
            ? (daysOfWeek is { Count: > 0 } ? "RECURRING" : "ONE_TIME")
            : scheduleType;

        return new SchedulePreviewRequest
        {
            ScheduleType = resolvedType,
            StartDate = resolvedDate,
            StartTime = resolvedTime,
            DurationMinutes = durationMinutes,
            DaysOfWeek = daysOfWeek,
            EndMode = endMode ?? (string.Equals(resolvedType, "RECURRING", StringComparison.OrdinalIgnoreCase) ? "BY_WEEKS" : null),
            Weeks = weeks,
            EndDate = endDate,
            TotalSessions = totalSessions
        };
    }

    private static string FormatCenterTime(DateTimeOffset utcOrOffset)
    {
        var local = utcOrOffset.ToOffset(VietnamOffset);
        return $"{local:HH:mm} ngày {local:dd/MM/yyyy}";
    }

    private static bool Overlaps(
        DateTimeOffset start1,
        DateTimeOffset end1,
        DateTimeOffset start2,
        DateTimeOffset end2) => start1 < end2 && start2 < end1;

    private static bool RoomsConflict(string? room1, string? room2)
    {
        if (string.IsNullOrWhiteSpace(room1) || string.IsNullOrWhiteSpace(room2))
            return true;

        return string.Equals(room1.Trim(), room2.Trim(), StringComparison.OrdinalIgnoreCase);
    }

    private Guid RequireRole(UserRole requiredRole)
    {
        if (!currentUser.IsAuthenticated || !currentUser.UserId.HasValue)
            throw new UnauthorizedAppException("Vui lòng đăng nhập để thực hiện thao tác này.");

        if (!RoleNames.TryParseUserRole(currentUser.Role, out var callerRole) || callerRole != requiredRole)
            throw new ForbiddenException("Bạn không có quyền thực hiện chức năng này.");

        return currentUser.UserId.Value;
    }

    private bool IsCenterManager() => HasRole(UserRole.CenterManager);

    private bool IsReceptionist() => HasRole(UserRole.Receptionist);

    private bool IsCoach() => HasRole(UserRole.Coach);

    private bool HasRole(UserRole expectedRole) =>
        currentUser.IsAuthenticated
        && RoleNames.TryParseUserRole(currentUser.Role, out var role)
        && role == expectedRole;

    private static object Snapshot(GroupClass c) => new
    {
        c.SportId,
        c.FacilityId,
        c.CoachId,
        c.ClassName,
        c.ScheduleTime,
        c.DurationMinutes,
        c.Capacity,
        c.CurrentEnrolled,
        c.Status,
        c.ApprovalStatus,
        c.Level,
        c.Room
    };
}
