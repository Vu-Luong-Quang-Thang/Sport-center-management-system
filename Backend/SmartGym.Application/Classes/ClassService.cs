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
    private static readonly TimeOnly OpeningTime = new(6, 0);
    private static readonly TimeOnly ClosingTime = new(22, 0);
    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;

    public SchedulePreviewResult PreviewSchedule(SchedulePreviewRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var requireLeadTime = !IsCenterManager();
        return schedulePolicy.Preview(request, _timeProvider.GetUtcNow(), requireLeadTime);
    }

    public async Task<SchedulePreviewResult> PreviewScheduleAsync(
        SchedulePreviewRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var preview = PreviewSchedule(request);
        if (!preview.IsValid || preview.Sessions.Count == 0)
            return preview;

        var effectiveFacilityId = request.FacilityId is { } fid && fid != Guid.Empty ? fid : (Guid?)null;
        var effectiveCoachId = request.CoachId is { } cid && cid != Guid.Empty ? cid : (Guid?)null;
        var effectiveRoomId = request.RoomId is { } rid && rid != Guid.Empty ? rid : (Guid?)null;
        Guid? callerCoachFacilityId = null;

        if (IsCoach())
        {
            var actorUserId = RequireRole(UserRole.Coach);
            var callerCoach = await referenceReader.GetCoachByUserIdAsync(actorUserId, cancellationToken)
                ?? throw new NotFoundException("Tài khoản Coach chưa có hồ sơ huấn luyện viên.");
            if (!callerCoach.IsActive)
                throw new ConflictException("Hồ sơ huấn luyện viên hiện đang bị khóa.");

            if (effectiveCoachId.HasValue && effectiveCoachId.Value != callerCoach.Id)
                throw new ForbiddenException("Huấn luyện viên chỉ được kiểm tra trùng lịch cho chính mình.");
            if (effectiveFacilityId.HasValue
                && (!callerCoach.FacilityId.HasValue || effectiveFacilityId.Value != callerCoach.FacilityId.Value))
            {
                throw new ForbiddenException("Huấn luyện viên chỉ được kiểm tra trùng lịch tại cơ sở trực thuộc.");
            }

            callerCoachFacilityId = callerCoach.FacilityId;
            effectiveCoachId = callerCoach.Id;
            effectiveFacilityId = callerCoach.FacilityId;
        }

        if (!effectiveFacilityId.HasValue && !effectiveCoachId.HasValue && !effectiveRoomId.HasValue)
            return preview;

        string? resolvedRoomName = request.Room;
        if (effectiveRoomId.HasValue)
        {
            var roomRef = await referenceReader.GetRoomAsync(effectiveRoomId.Value, cancellationToken);
            if (roomRef is not null)
            {
                if (IsCoach()
                    && roomRef.FacilityId.HasValue
                    && (!callerCoachFacilityId.HasValue || roomRef.FacilityId.Value != callerCoachFacilityId.Value))
                {
                    throw new ForbiddenException("Huấn luyện viên chỉ được kiểm tra trùng lịch phòng tại cơ sở trực thuộc.");
                }

                resolvedRoomName = roomRef.Name;
                effectiveFacilityId ??= roomRef.FacilityId;
            }
        }

        var windows = preview.Sessions
            .Select(s => (s.SessionNumber, StartUtc: s.StartAt.ToUniversalTime(), EndUtc: s.EndAt.ToUniversalTime()))
            .ToArray();

        var conflicts = await EvaluateScheduleConflictsAsync(
            effectiveCoachId,
            effectiveFacilityId,
            effectiveRoomId,
            resolvedRoomName,
            windows,
            request.ExcludeClassId,
            cancellationToken);

        var conflictsBySession = conflicts
            .GroupBy(c => c.SessionNumber)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<ScheduleConflictDetail>)g.ToArray());

        var annotatedSessions = preview.Sessions
            .Select(s =>
            {
                conflictsBySession.TryGetValue(s.SessionNumber, out var sessionConflicts);
                return s with
                {
                    HasConflict = sessionConflicts is { Count: > 0 },
                    Conflicts = sessionConflicts
                };
            })
            .ToArray();

        return preview with
        {
            Sessions = annotatedSessions,
            HasConflicts = conflicts.Count > 0,
            ConflictCount = conflicts.Count,
            Conflicts = conflicts
        };
    }

    public async Task<RoomAvailabilityResponse> GetRoomAvailabilityAsync(
        Guid facilityId,
        Guid roomId,
        DateOnly date,
        Guid? coachId = null,
        Guid? excludeClassId = null,
        CancellationToken cancellationToken = default)
    {
        if (facilityId == Guid.Empty)
            throw new ValidationException("FacilityId không hợp lệ.");
        if (roomId == Guid.Empty)
            throw new ValidationException("RoomId không hợp lệ.");

        var actorUserId = RequireManagerOrCoach();
        if (IsCoach())
        {
            var callerCoach = await referenceReader.GetCoachByUserIdAsync(actorUserId, cancellationToken)
                ?? throw new NotFoundException("Tài khoản Coach chưa có hồ sơ huấn luyện viên.");
            if (!callerCoach.IsActive)
                throw new ConflictException("Hồ sơ huấn luyện viên hiện đang bị khóa.");
            if (!callerCoach.FacilityId.HasValue || callerCoach.FacilityId.Value != facilityId)
                throw new ForbiddenException("Huấn luyện viên chỉ được xem lịch trống phòng tại cơ sở trực thuộc.");
            if (coachId.HasValue && coachId.Value != Guid.Empty && coachId.Value != callerCoach.Id)
                throw new ForbiddenException("Huấn luyện viên chỉ được xem lịch bận của chính mình.");

            coachId = callerCoach.Id;
        }

        var facility = await referenceReader.GetFacilityAsync(facilityId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở tập luyện.");
        if (!facility.IsActive)
            throw new ConflictException($"Cơ sở '{facility.Name}' hiện đang ngừng hoạt động.");

        var room = await referenceReader.GetRoomAsync(roomId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy phòng tập.");
        if (!room.IsActive)
            throw new ConflictException($"Phòng '{room.Name}' hiện đang ngừng hoạt động.");
        if (room.FacilityId.HasValue && room.FacilityId.Value != facilityId)
            throw new ValidationException($"Phòng '{room.Name}' không thuộc cơ sở '{facility.Name}'.");

        var effectiveCoachId = coachId is { } cid && cid != Guid.Empty ? cid : (Guid?)null;
        var effectiveExcludeId = excludeClassId is { } eid && eid != Guid.Empty ? eid : (Guid?)null;

        var dayOpenLocal = new DateTimeOffset(date.ToDateTime(OpeningTime, DateTimeKind.Unspecified), VietnamOffset);
        var dayCloseLocal = new DateTimeOffset(date.ToDateTime(ClosingTime, DateTimeKind.Unspecified), VietnamOffset);
        var dayOpenUtc = dayOpenLocal.ToUniversalTime();
        var dayCloseUtc = dayCloseLocal.ToUniversalTime();

        var candidates = await repository.GetBlockingClassesInRangeAsync(
            dayOpenUtc.AddHours(-4),
            dayCloseUtc,
            effectiveCoachId,
            facilityId,
            roomId,
            effectiveExcludeId,
            includePending: true,
            cancellationToken);

        var matching = candidates
            .Select(c =>
            {
                var matchesRoom = DoesClassOccupyRoom(c, facilityId, roomId, room.Name);
                var matchesCoach = effectiveCoachId.HasValue && c.CoachId == effectiveCoachId.Value;
                return (Class: c, MatchesRoom: matchesRoom, MatchesCoach: matchesCoach);
            })
            .Where(x => (x.MatchesRoom || x.MatchesCoach) && Overlaps(dayOpenUtc, dayCloseUtc, x.Class.ScheduleTime, x.Class.EndsAt))
            .OrderBy(x => x.Class.ScheduleTime)
            .ToList();

        var sportIds = matching.Where(x => x.Class.SportId.HasValue).Select(x => x.Class.SportId!.Value).Distinct().ToArray();
        var coachIds = matching.Where(x => x.Class.CoachId.HasValue).Select(x => x.Class.CoachId!.Value).Distinct().ToArray();
        var sportNames = await referenceReader.GetSportNamesAsync(sportIds, cancellationToken);
        var coachNames = await referenceReader.GetCoachNamesAsync(coachIds, cancellationToken);

        var busySlots = new List<RoomBusySlot>(matching.Count);
        var clampedIntervals = new List<(DateTimeOffset StartLocal, DateTimeOffset EndLocal)>(matching.Count);

        foreach (var item in matching)
        {
            var c = item.Class;
            var startLocal = c.ScheduleTime.ToOffset(VietnamOffset);
            var endLocal = c.EndsAt.ToOffset(VietnamOffset);
            var conflictSource = item.MatchesRoom && item.MatchesCoach
                ? "room_and_coach"
                : item.MatchesRoom
                    ? "room"
                    : "coach";

            busySlots.Add(new RoomBusySlot(
                c.Id,
                c.ClassName,
                c.SportId.HasValue && sportNames.TryGetValue(c.SportId.Value, out var sName) ? sName : null,
                c.CoachId.HasValue && coachNames.TryGetValue(c.CoachId.Value, out var cName) ? cName : null,
                c.ApprovalStatus,
                conflictSource,
                startLocal,
                endLocal,
                startLocal.ToString("HH:mm"),
                endLocal.ToString("HH:mm")));

            var clampedStart = startLocal < dayOpenLocal ? dayOpenLocal : startLocal;
            var clampedEnd = endLocal > dayCloseLocal ? dayCloseLocal : endLocal;
            if (clampedEnd > clampedStart)
                clampedIntervals.Add((clampedStart, clampedEnd));
        }

        var freeSlots = ComputeFreeSlots(dayOpenLocal, dayCloseLocal, clampedIntervals);

        return new RoomAvailabilityResponse(
            facility.Id,
            facility.Name,
            room.Id,
            room.Name,
            room.MaxCapacity,
            date,
            OpeningTime.ToString("HH:mm"),
            ClosingTime.ToString("HH:mm"),
            busySlots,
            freeSlots);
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
            mapped.RoomId,
            mapped.SeriesId,
            mapped.SessionNumber,
            mapped.ClassType,
            mapped.ClassName,
            mapped.ScheduleTime,
            mapped.EndsAt,
            mapped.DurationMinutes,
            mapped.ConfiguredCapacity,
            mapped.Capacity,
            mapped.EffectiveCapacity,
            mapped.CurrentEnrolled,
            mapped.AvailableSpots,
            mapped.Status,
            mapped.ApprovalStatus,
            mapped.Level,
            mapped.Room,
            mapped.RoomMaxCapacity,
            mapped.CreatedAt,
            enrolledMembers);
    }

    private async Task<IReadOnlyList<ClassResponse>> CreateBatchInternalAsync(
        Guid sportId,
        Guid facilityId,
        Guid coachId,
        Guid? roomId,
        string? classType,
        string className,
        int capacity,
        string? level,
        string? room,
        SchedulePreviewRequest previewRequest,
        string approvalStatus,
        bool requireLeadTime24Hours,
        Guid actorUserId,
        CancellationToken cancellationToken)
    {
        if (capacity <= 0)
            throw new ValidationException("Sĩ số tối đa phải lớn hơn 0.");

        var nowUtc = _timeProvider.GetUtcNow();
        var preview = schedulePolicy.Preview(previewRequest, nowUtc, requireLeadTime24Hours);
        if (!preview.IsValid || preview.Sessions.Count == 0)
            throw new ValidationException(string.Join(" ", preview.Errors));

        var sessionWindows = preview.Sessions
            .Select(s => (s.SessionNumber, StartUtc: s.StartAt.ToUniversalTime(), EndUtc: s.EndAt.ToUniversalTime()))
            .ToArray();

        var effectiveRoomId = roomId is { } rid && rid != Guid.Empty ? rid : (Guid?)null;
        var lockRoomIds = effectiveRoomId.HasValue ? new[] { effectiveRoomId.Value } : [];

        var (createdClasses, coachUserId) = await repository.ExecuteInTransactionAsync(
            async ct =>
            {
                await repository.AcquireSchedulingLocksAsync([coachId], [facilityId], lockRoomIds, ct);
                var (sport, _, coach) = await ValidateReferencesAsync(sportId, facilityId, coachId, ct);
                var (resolvedRoomName, normalizedClassType, normalizedLevel) = await ValidateRoomAndClassRulesAsync(
                    sport,
                    facilityId,
                    effectiveRoomId,
                    room,
                    classType,
                    capacity,
                    level,
                    ct);

                var conflicts = await EvaluateScheduleConflictsAsync(
                    coachId,
                    facilityId,
                    effectiveRoomId,
                    resolvedRoomName,
                    sessionWindows,
                    excludeClassId: null,
                    ct);

                if (conflicts.Count > 0)
                    throw BuildScheduleConflictException(conflicts);

                var createdAtUtc = _timeProvider.GetUtcNow();
                Guid? seriesId = sessionWindows.Length > 1 ? Guid.NewGuid() : null;
                var entities = sessionWindows
                    .Select(w => GroupClass.CreateScheduled(
                        sportId,
                        coachId,
                        facilityId,
                        className,
                        w.StartUtc,
                        previewRequest.DurationMinutes,
                        capacity,
                        approvalStatus,
                        normalizedLevel,
                        resolvedRoomName,
                        createdAtUtc,
                        effectiveRoomId,
                        seriesId,
                        w.SessionNumber,
                        normalizedClassType))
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
                seriesId = createdClasses[0].SeriesId,
                sportId,
                facilityId,
                roomId = createdClasses[0].RoomId,
                coachId,
                classType = createdClasses[0].ClassType,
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

        var isSportOffered = await referenceReader.IsSportOfferedAtFacilityAsync(facilityId, sportId, cancellationToken);
        if (!isSportOffered)
            throw new ValidationException($"Cơ sở '{facility.Name}' chưa đăng ký tổ chức bộ môn '{sport.Name}'.");

        var coach = await referenceReader.GetCoachAsync(coachId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy huấn luyện viên.");
        if (!coach.IsActive)
            throw new ConflictException($"Huấn luyện viên '{coach.FullName}' hiện đang ngừng hoạt động.");

        if (coach.FacilityId.HasValue && coach.FacilityId.Value != facilityId)
            throw new ValidationException($"Huấn luyện viên '{coach.FullName}' trực thuộc cơ sở khác, không thể phụ trách lớp tại '{facility.Name}'.");

        var isQualified = await referenceReader.HasCoachSportSpecializationAsync(coachId, sportId, cancellationToken);
        if (!isQualified)
            throw new ValidationException($"Huấn luyện viên '{coach.FullName}' chưa được phân công chuyên môn cho bộ môn '{sport.Name}'.");

        return (sport, facility, coach);
    }

    private async Task<(string? RoomName, string ClassType, string? Level)> ValidateRoomAndClassRulesAsync(
        SportReference sport,
        Guid facilityId,
        Guid? roomId,
        string? roomNameFallback,
        string? classType,
        int capacity,
        string? level,
        CancellationToken cancellationToken)
    {
        string? normalizedLevel = null;
        if (!string.IsNullOrWhiteSpace(level))
        {
            normalizedLevel = TrainingLevels.TryResolveCanonical(level)
                ?? throw new ValidationException("Trình độ lớp học không hợp lệ. Chỉ chấp nhận: Cơ bản (beginner), Trung cấp (intermediate), Nâng cao (advanced), Mọi trình độ (all_levels).");
        }

        var normalizedClassType = string.IsNullOrWhiteSpace(classType)
            ? (sport.RequiresPrivateClass ? ClassTypes.Private : ClassTypes.Group)
            : ClassTypes.Normalize(classType)!;

        if (!ClassTypes.IsSupported(normalizedClassType))
            throw new ValidationException("Loại lớp chỉ hỗ trợ 'group' (Lớp nhóm) hoặc 'private' (Lớp riêng).");

        if (sport.RequiresPrivateClass && normalizedClassType != ClassTypes.Private)
            throw new ValidationException($"Bộ môn '{sport.Name}' là bộ môn đặc thù bắt buộc mở lớp riêng (private).");

        if (normalizedClassType == ClassTypes.Private && !sport.SupportsPrivateClass && !sport.RequiresPrivateClass)
            throw new ValidationException($"Bộ môn '{sport.Name}' hiện chưa cấu hình hỗ trợ mở lớp riêng (private).");

        if (normalizedClassType == ClassTypes.Private && capacity > 4)
            throw new ValidationException("Lớp riêng (1-1 / đặc thù) chỉ cho phép tối đa 4 học viên mỗi buổi.");

        if (!roomId.HasValue || roomId.Value == Guid.Empty)
            return (roomNameFallback, normalizedClassType, normalizedLevel);

        var room = await referenceReader.GetRoomAsync(roomId.Value, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy phòng tập được chọn.");

        if (!room.IsActive)
            throw new ConflictException($"Phòng '{room.Name}' hiện đang ngừng hoạt động.");

        if (room.FacilityId.HasValue && room.FacilityId.Value != facilityId)
            throw new ValidationException($"Phòng '{room.Name}' không thuộc cơ sở đã chọn.");

        var allowedRoomSports = new HashSet<Guid>();
        if (room.SportId.HasValue)
            allowedRoomSports.Add(room.SportId.Value);
        if (room.SportIds is not null)
        {
            foreach (var sid in room.SportIds)
                allowedRoomSports.Add(sid);
        }

        if (allowedRoomSports.Count > 0 && !allowedRoomSports.Contains(sport.Id))
            throw new ValidationException($"Phòng '{room.Name}' không hỗ trợ bộ môn '{sport.Name}'.");

        if (capacity > room.MaxCapacity)
            throw new ValidationException(
                $"Sĩ số tối đa của lớp ({capacity} người) vượt quá sức chứa tối đa của phòng '{room.Name}' ({room.MaxCapacity} người).");

        return (room.Name, normalizedClassType, normalizedLevel);
    }

    private async Task<IReadOnlyList<ScheduleConflictDetail>> EvaluateScheduleConflictsAsync(
        Guid? coachId,
        Guid? facilityId,
        Guid? roomId,
        string? roomName,
        IReadOnlyList<(int SessionNumber, DateTimeOffset StartUtc, DateTimeOffset EndUtc)> targetWindows,
        Guid? excludeClassId,
        CancellationToken cancellationToken)
    {
        if (targetWindows.Count == 0 || (!coachId.HasValue && !facilityId.HasValue && !roomId.HasValue))
            return [];

        var minStart = targetWindows.Min(w => w.StartUtc).AddDays(-1);
        var maxEnd = targetWindows.Max(w => w.EndUtc);

        var existingClasses = await repository.GetBlockingClassesInRangeAsync(
            minStart,
            maxEnd,
            coachId,
            facilityId,
            roomId,
            excludeClassId,
            includePending: false,
            cancellationToken);

        if (existingClasses.Count == 0)
            return [];

        var coachIds = existingClasses.Where(c => c.CoachId.HasValue).Select(c => c.CoachId!.Value).Distinct().ToArray();
        var roomIds = existingClasses.Where(c => c.RoomId.HasValue).Select(c => c.RoomId!.Value).Distinct().ToArray();
        var coachNames = await referenceReader.GetCoachNamesAsync(coachIds, cancellationToken);
        var rooms = await referenceReader.GetRoomsAsync(roomIds, cancellationToken);

        var conflicts = new List<ScheduleConflictDetail>();

        foreach (var (sessionNumber, startUtc, endUtc) in targetWindows)
        {
            foreach (var existing in existingClasses)
            {
                if (!Overlaps(startUtc, endUtc, existing.ScheduleTime, existing.EndsAt))
                    continue;

                var isCoachConflict = coachId.HasValue && existing.CoachId == coachId.Value;
                var isRoomConflict = DoesClassConflictWithRoom(existing, facilityId, roomId, roomName);
                if (!isCoachConflict && !isRoomConflict)
                    continue;

                var existingRoomName = existing.RoomId.HasValue && rooms.TryGetValue(existing.RoomId.Value, out var rRef)
                    ? rRef.Name
                    : existing.Room;
                var existingCoachName = existing.CoachId.HasValue && coachNames.TryGetValue(existing.CoachId.Value, out var cName)
                    ? cName
                    : null;

                var conflictType = isCoachConflict && isRoomConflict
                    ? "room_and_coach"
                    : isCoachConflict
                        ? "coach"
                        : "room";

                var roomLabel = string.IsNullOrWhiteSpace(existingRoomName)
                    ? "cơ sở này"
                    : $"phòng '{existingRoomName}'";

                var message = conflictType switch
                {
                    "room_and_coach" =>
                        $"Buổi #{sessionNumber}: trùng cả HLV và {roomLabel} với lớp '{existing.ClassName}' ({FormatCenterTimeRange(existing.ScheduleTime, existing.EndsAt)}).",
                    "coach" =>
                        $"Buổi #{sessionNumber}: huấn luyện viên đã có lớp '{existing.ClassName}' lúc {FormatCenterTimeRange(existing.ScheduleTime, existing.EndsAt)}.",
                    _ =>
                        $"Buổi #{sessionNumber}: trùng lịch tại {roomLabel} với lớp '{existing.ClassName}' ({FormatCenterTimeRange(existing.ScheduleTime, existing.EndsAt)})."
                };

                conflicts.Add(new ScheduleConflictDetail(
                    sessionNumber,
                    conflictType,
                    existing.Id,
                    existing.ClassName,
                    existingRoomName,
                    existingCoachName,
                    existing.ScheduleTime.ToOffset(VietnamOffset),
                    existing.EndsAt.ToOffset(VietnamOffset),
                    existing.ApprovalStatus,
                    message));
            }
        }

        return conflicts;
    }

    private static ConflictException BuildScheduleConflictException(IReadOnlyList<ScheduleConflictDetail> conflicts)
    {
        var summary = conflicts.Count == 1
            ? conflicts[0].Message
            : $"Phát hiện {conflicts.Count} xung đột lịch: {conflicts[0].Message}";

        return new ConflictException(summary, conflicts);
    }

    private static bool DoesClassOccupyRoom(
        GroupClass existing,
        Guid facilityId,
        Guid roomId,
        string roomName)
    {
        if (existing.RoomId.HasValue)
            return existing.RoomId.Value == roomId;

        return existing.FacilityId == facilityId && RoomsConflict(roomName, existing.Room);
    }

    private static bool DoesClassConflictWithRoom(
        GroupClass existing,
        Guid? targetFacilityId,
        Guid? targetRoomId,
        string? targetRoomName)
    {
        if (targetRoomId.HasValue)
        {
            if (existing.RoomId.HasValue)
                return existing.RoomId.Value == targetRoomId.Value;

            return targetFacilityId.HasValue
                && existing.FacilityId == targetFacilityId.Value
                && RoomsConflict(targetRoomName, existing.Room);
        }

        return targetFacilityId.HasValue
            && existing.FacilityId == targetFacilityId.Value
            && RoomsConflict(targetRoomName, existing.Room);
    }

    private static IReadOnlyList<RoomAvailabilitySlot> ComputeFreeSlots(
        DateTimeOffset dayOpenLocal,
        DateTimeOffset dayCloseLocal,
        List<(DateTimeOffset StartLocal, DateTimeOffset EndLocal)> clampedBusyIntervals)
    {
        if (clampedBusyIntervals.Count == 0)
        {
            var fullDuration = (int)(dayCloseLocal - dayOpenLocal).TotalMinutes;
            return
            [
                new RoomAvailabilitySlot(
                    dayOpenLocal,
                    dayCloseLocal,
                    dayOpenLocal.ToString("HH:mm"),
                    dayCloseLocal.ToString("HH:mm"),
                    fullDuration)
            ];
        }

        var ordered = clampedBusyIntervals
            .OrderBy(i => i.StartLocal)
            .ThenBy(i => i.EndLocal)
            .ToList();

        var merged = new List<(DateTimeOffset StartLocal, DateTimeOffset EndLocal)>(ordered.Count);
        foreach (var interval in ordered)
        {
            if (merged.Count == 0 || interval.StartLocal > merged[^1].EndLocal)
            {
                merged.Add(interval);
            }
            else if (interval.EndLocal > merged[^1].EndLocal)
            {
                merged[^1] = (merged[^1].StartLocal, interval.EndLocal);
            }
        }

        var freeSlots = new List<RoomAvailabilitySlot>();
        var cursor = dayOpenLocal;

        foreach (var busy in merged)
        {
            if (busy.StartLocal > cursor)
            {
                var minutes = (int)(busy.StartLocal - cursor).TotalMinutes;
                if (minutes >= ClassSchedulePolicy.MinDurationMinutes)
                {
                    freeSlots.Add(new RoomAvailabilitySlot(
                        cursor,
                        busy.StartLocal,
                        cursor.ToString("HH:mm"),
                        busy.StartLocal.ToString("HH:mm"),
                        minutes));
                }
            }

            if (busy.EndLocal > cursor)
                cursor = busy.EndLocal;
        }

        if (dayCloseLocal > cursor)
        {
            var trailingMinutes = (int)(dayCloseLocal - cursor).TotalMinutes;
            if (trailingMinutes >= ClassSchedulePolicy.MinDurationMinutes)
            {
                freeSlots.Add(new RoomAvailabilitySlot(
                    cursor,
                    dayCloseLocal,
                    cursor.ToString("HH:mm"),
                    dayCloseLocal.ToString("HH:mm"),
                    trailingMinutes));
            }
        }

        return freeSlots;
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
        var roomIds = classes.Where(c => c.RoomId.HasValue).Select(c => c.RoomId!.Value).Distinct().ToArray();

        var sportNames = await referenceReader.GetSportNamesAsync(sportIds, cancellationToken);
        var facilityNames = await referenceReader.GetFacilityNamesAsync(facilityIds, cancellationToken);
        var coachNames = await referenceReader.GetCoachNamesAsync(coachIds, cancellationToken);
        var rooms = await referenceReader.GetRoomsAsync(roomIds, cancellationToken);

        return classes.Select(c =>
        {
            RoomReference? room = null;
            if (c.RoomId.HasValue)
                rooms.TryGetValue(c.RoomId.Value, out room);

            var roomMaxCapacity = room is not null ? room.MaxCapacity : c.RoomId.HasValue ? 0 : (int?)null;
            var effectiveCapacity = roomMaxCapacity.HasValue
                ? Math.Min(c.Capacity, roomMaxCapacity.Value)
                : c.Capacity;

            return new ClassResponse(
                c.Id,
                c.SportId,
                c.SportId.HasValue && sportNames.TryGetValue(c.SportId.Value, out var sName) ? sName : null,
                c.FacilityId,
                c.FacilityId.HasValue && facilityNames.TryGetValue(c.FacilityId.Value, out var fName) ? fName : null,
                c.CoachId,
                c.CoachId.HasValue && coachNames.TryGetValue(c.CoachId.Value, out var cName) ? cName : null,
                c.RoomId,
                c.SeriesId,
                c.SessionNumber,
                c.ClassType,
                c.ClassName,
                c.ScheduleTime,
                c.EndsAt,
                c.DurationMinutes,
                c.Capacity,
                effectiveCapacity,
                effectiveCapacity,
                c.CurrentEnrolled,
                Math.Max(0, effectiveCapacity - c.CurrentEnrolled),
                c.Status,
                c.ApprovalStatus,
                c.Level,
                room?.Name ?? c.Room,
                roomMaxCapacity,
                c.CreatedAt);
        }).ToArray();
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
        DateOnly? endDate,
        int? totalSessions)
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

        var resolvedEndMode = !string.IsNullOrWhiteSpace(endMode)
            ? endMode
            : string.Equals(resolvedType, "RECURRING", StringComparison.OrdinalIgnoreCase)
                ? (endDate.HasValue
                    ? ScheduleEndModes.ByEndDate
                    : totalSessions.HasValue
                        ? ScheduleEndModes.BySessions
                        : ScheduleEndModes.ByWeeks)
                : null;

        return new SchedulePreviewRequest
        {
            ScheduleType = resolvedType,
            StartDate = resolvedDate,
            StartTime = resolvedTime,
            DurationMinutes = durationMinutes,
            DaysOfWeek = daysOfWeek,
            EndMode = resolvedEndMode,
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

    private static string FormatCenterTimeRange(DateTimeOffset startUtcOrOffset, DateTimeOffset endUtcOrOffset)
    {
        var startLocal = startUtcOrOffset.ToOffset(VietnamOffset);
        var endLocal = endUtcOrOffset.ToOffset(VietnamOffset);
        return $"{startLocal:HH:mm}–{endLocal:HH:mm} ngày {startLocal:dd/MM/yyyy}";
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

    private Guid RequireManagerOrCoach()
    {
        if (!currentUser.IsAuthenticated || !currentUser.UserId.HasValue)
            throw new UnauthorizedAppException("Vui lòng đăng nhập để thực hiện thao tác này.");

        if (!RoleNames.TryParseUserRole(currentUser.Role, out var callerRole)
            || callerRole is not (UserRole.CenterManager or UserRole.Coach))
        {
            throw new ForbiddenException("Bạn không có quyền thực hiện chức năng này.");
        }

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
        c.RoomId,
        c.SeriesId,
        c.SessionNumber,
        c.ClassType,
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
