using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Sports;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Facilities;

public sealed class FacilityCatalogService(
    IFacilityRepository facilities,
    ISportRepository sports,
    ICoachSportRepository coachSports,
    IFacilityCatalogRepository catalog,
    TimeProvider? timeProvider = null) : IFacilityCatalogService
{
    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;

    public async Task<IReadOnlyList<RoomResponse>> GetFacilityRoomsAsync(
        Guid facilityId,
        Guid? sportId = null,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var facility = await facilities.GetByIdAsync(facilityId, includeInactive, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        var rooms = await catalog.GetRoomsByFacilityAsync(facility.Id, sportId, includeInactive, cancellationToken);
        var mapped = rooms.Select(r => MapRoom(r, facility.Name)).ToList();

        if (sportId.HasValue)
        {
            return mapped
                .OrderBy(r => r.IsMultiPurpose)
                .ThenBy(r => r.Name, StringComparer.OrdinalIgnoreCase)
                .ToArray();
        }

        return mapped
            .OrderByDescending(r => r.IsActive)
            .ThenBy(r => r.Name, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    public async Task<RoomResponse> CreateRoomAsync(
        Guid facilityId,
        RoomWriteRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var facility = await facilities.GetByIdAsync(facilityId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        if (!facility.Status)
        {
            throw new ConflictException("Không thể thêm phòng tập vào cơ sở đang ngừng hoạt động.");
        }

        var name = NormalizeRequiredRoomName(request.Name);
        ValidateMaxCapacity(request.MaxCapacity);
        var roomType = NormalizeRoomType(request.RoomType);

        if (await catalog.RoomNameExistsAsync(facilityId, name.ToLowerInvariant(), excludeRoomId: null, cancellationToken))
        {
            throw new ConflictException($"Phòng '{name}' đã tồn tại tại cơ sở '{facility.Name}'.");
        }

        var normalizedSportIds = NormalizeSportIds(request.SportId, request.SportIds);
        await EnsureSportsValidAndOfferedAtFacilityAsync(facility, normalizedSportIds, cancellationToken);

        var primarySportId = ResolvePrimarySportId(request.SportId, normalizedSportIds);
        var room = new Room
        {
            Id = Guid.NewGuid(),
            FacilityId = facility.Id,
            SportId = primarySportId,
            Name = name,
            MaxCapacity = request.MaxCapacity,
            RoomType = roomType,
            Status = request.IsActive ?? true,
            CreatedAt = _timeProvider.GetUtcNow()
        };

        await catalog.AddRoomAsync(room, normalizedSportIds, cancellationToken);

        var saved = await catalog.GetRoomByIdAsync(facility.Id, room.Id, includeInactive: true, cancellationToken)
            ?? room;
        return MapRoom(saved, facility.Name);
    }

    public async Task<RoomResponse> UpdateRoomAsync(
        Guid facilityId,
        Guid roomId,
        RoomWriteRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var facility = await facilities.GetByIdAsync(facilityId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        var room = await catalog.GetRoomByIdAsync(facilityId, roomId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy phòng tập thuộc cơ sở này.");

        var name = NormalizeRequiredRoomName(request.Name);
        ValidateMaxCapacity(request.MaxCapacity);
        var roomType = NormalizeRoomType(request.RoomType ?? room.RoomType);

        if (await catalog.RoomNameExistsAsync(facilityId, name.ToLowerInvariant(), excludeRoomId: roomId, cancellationToken))
        {
            throw new ConflictException($"Phòng '{name}' đã tồn tại tại cơ sở '{facility.Name}'.");
        }

        var nowUtc = _timeProvider.GetUtcNow();

        // Enforce room.max_capacity >= future classes' capacity (blocks shrinking room below existing classes).
        if (request.MaxCapacity < room.MaxCapacity)
        {
            var maxFutureClassCapacity = await catalog.GetMaxFutureActiveClassCapacityInRoomAsync(
                roomId,
                nowUtc,
                cancellationToken);
            if (maxFutureClassCapacity.HasValue && maxFutureClassCapacity.Value > request.MaxCapacity)
            {
                throw new ConflictException(
                    $"Không thể giảm sức chứa phòng xuống {request.MaxCapacity} người vì vẫn còn lớp học sắp diễn ra có sĩ số tối đa {maxFutureClassCapacity.Value} người.");
            }
        }

        var nextStatus = request.IsActive ?? room.Status;
        if (room.Status && !nextStatus)
        {
            if (await catalog.HasFutureActiveClassesInRoomAsync(roomId, nowUtc, cancellationToken))
            {
                throw new ConflictException("Không thể ngừng hoạt động phòng tập vì vẫn còn lớp học sắp diễn ra tại phòng này.");
            }
        }

        var normalizedSportIds = NormalizeSportIds(request.SportId, request.SportIds);
        await EnsureSportsValidAndOfferedAtFacilityAsync(facility, normalizedSportIds, cancellationToken);

        if (normalizedSportIds.Length > 0)
        {
            var allowedSet = normalizedSportIds.ToHashSet();
            var futureClassSportIds = await catalog.GetFutureActiveClassSportIdsInRoomAsync(
                roomId,
                nowUtc,
                cancellationToken);
            if (futureClassSportIds.Any(sid => !allowedSet.Contains(sid)))
            {
                throw new ConflictException(
                    "Không thể giới hạn bộ môn của phòng vì vẫn còn lớp học sắp diễn ra thuộc bộ môn khác trong phòng này.");
            }
        }

        room.Name = name;
        room.MaxCapacity = request.MaxCapacity;
        room.RoomType = roomType;
        room.SportId = ResolvePrimarySportId(request.SportId, normalizedSportIds);
        room.Status = nextStatus;

        await catalog.UpdateRoomSportsAsync(room, normalizedSportIds, cancellationToken);

        var updated = await catalog.GetRoomByIdAsync(facility.Id, room.Id, includeInactive: true, cancellationToken)
            ?? room;
        return MapRoom(updated, facility.Name);
    }

    public async Task<RoomDeleteResult> DeleteRoomAsync(
        Guid facilityId,
        Guid roomId,
        CancellationToken cancellationToken = default)
    {
        var room = await catalog.GetRoomByIdAsync(facilityId, roomId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy phòng tập thuộc cơ sở này.");

        var nowUtc = _timeProvider.GetUtcNow();
        if (await catalog.HasFutureActiveClassesInRoomAsync(roomId, nowUtc, cancellationToken))
        {
            throw new ConflictException("Không thể xóa hoặc ngừng hoạt động phòng tập vì vẫn còn lớp học sắp diễn ra tại phòng này.");
        }

        if (await catalog.HasAnyClassReferencesInRoomAsync(roomId, cancellationToken))
        {
            if (room.Status)
            {
                room.Status = false;
                await catalog.SaveChangesAsync(cancellationToken);
            }

            return new RoomDeleteResult(room.Id, SoftDisabled: true);
        }

        await catalog.DeleteRoomAsync(room, cancellationToken);
        return new RoomDeleteResult(room.Id, SoftDisabled: false);
    }

    public async Task<FacilitySportsResponse> GetFacilitySportsAsync(
        Guid facilityId,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var facility = await facilities.GetByIdAsync(facilityId, includeInactive, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        var links = await catalog.GetFacilitySportsAsync(facility.Id, includeInactive, cancellationToken);
        var items = links
            .Where(fs => fs.Sport is not null)
            .OrderBy(fs => fs.Sport.Name, StringComparer.OrdinalIgnoreCase)
            .Select(fs => new FacilitySportItemResponse(
                fs.SportId,
                fs.Sport.Name,
                fs.Sport.Description,
                fs.Sport.ImageUrl,
                fs.Sport.Status,
                fs.Sport.SupportsPrivateClass,
                fs.Sport.RequiresPrivateClass,
                fs.Status))
            .ToArray();

        return new FacilitySportsResponse(facility.Id, facility.Name, items);
    }

    public async Task<FacilitySportsResponse> ReplaceFacilitySportsAsync(
        Guid facilityId,
        UpdateFacilitySportsRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var facility = await facilities.GetByIdAsync(facilityId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        if (!facility.Status)
        {
            throw new ConflictException("Không thể cập nhật danh mục bộ môn cho cơ sở đang ngừng hoạt động.");
        }

        var requestedIds = (request.SportIds ?? []).Distinct().ToArray();
        if (requestedIds.Any(id => id == Guid.Empty))
        {
            throw new ArgumentException("Danh sách SportIds chứa giá trị không hợp lệ.");
        }

        if (requestedIds.Length > 0)
        {
            var activeSports = await sports.GetByIdsAsync(requestedIds, includeInactive: false, cancellationToken);
            if (activeSports.Count != requestedIds.Length)
            {
                throw new NotFoundException("Một hoặc nhiều bộ môn không tồn tại hoặc đã ngừng hoạt động.");
            }
        }

        var existingLinks = await catalog.GetFacilitySportsAsync(facility.Id, includeInactive: true, cancellationToken);
        var requestedSet = requestedIds.ToHashSet();
        var nowUtc = _timeProvider.GetUtcNow();

        foreach (var removed in existingLinks.Where(fs => fs.Status && fs.Sport is { Status: true } && !requestedSet.Contains(fs.SportId)))
        {
            if (await catalog.HasFutureActiveClassesAtFacilitySportAsync(facility.Id, removed.SportId, nowUtc, cancellationToken))
            {
                throw new ConflictException(
                    $"Không thể gỡ bộ môn '{removed.Sport.Name}' khỏi cơ sở '{facility.Name}' vì vẫn còn lớp học sắp diễn ra.");
            }

            if (await catalog.HasActiveCoachesTeachingSportAtFacilityAsync(facility.Id, removed.SportId, cancellationToken))
            {
                throw new ConflictException(
                    $"Không thể gỡ bộ môn '{removed.Sport.Name}' khỏi cơ sở '{facility.Name}' vì vẫn còn huấn luyện viên thuộc cơ sở đang phụ trách bộ môn này.");
            }

            if (await catalog.HasActiveRoomsRestrictedToSportAtFacilityAsync(facility.Id, removed.SportId, cancellationToken))
            {
                throw new ConflictException(
                    $"Không thể gỡ bộ môn '{removed.Sport.Name}' khỏi cơ sở '{facility.Name}' vì vẫn còn phòng tập đang gắn riêng cho bộ môn này.");
            }
        }

        await catalog.ReplaceFacilitySportsAsync(facility.Id, requestedIds, cancellationToken);
        return await GetFacilitySportsAsync(facility.Id, includeInactive: false, cancellationToken);
    }

    public async Task<IReadOnlyList<SportCoachSummaryResponse>> GetFacilityCoachesAsync(
        Guid facilityId,
        Guid? sportId = null,
        bool includeInactive = false,
        bool includeEmail = false,
        CancellationToken cancellationToken = default)
    {
        var facility = await facilities.GetByIdAsync(facilityId, includeInactive, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        var coaches = await catalog.GetCoachesByFacilityAsync(facility.Id, sportId, includeInactive, cancellationToken);
        return coaches.Select(c => new SportCoachSummaryResponse(
            c.Id,
            c.UserId,
            c.User?.FullName ?? string.Empty,
            includeEmail ? c.User?.Email : null,
            c.Specialty,
            c.ExperienceYears,
            c.Rating,
            c.Status && (c.User?.Status ?? true),
            c.FacilityId,
            c.Facility?.Name ?? facility.Name)).ToArray();
    }

    public async Task<CoachFacilityAssignmentResponse> AssignCoachFacilityAsync(
        Guid coachId,
        AssignCoachFacilityRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (request.FacilityId == Guid.Empty)
        {
            throw new ArgumentException("FacilityId không hợp lệ.");
        }

        var coach = await catalog.GetCoachTrackedByIdAsync(coachId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy huấn luyện viên.");

        if (!coach.Status || (coach.User is not null && !coach.User.Status))
        {
            throw new ConflictException("Huấn luyện viên đang ở trạng thái tạm ngừng hoạt động.");
        }

        var targetFacility = await facilities.GetByIdAsync(request.FacilityId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        if (!targetFacility.Status)
        {
            throw new ConflictException($"Cơ sở '{targetFacility.Name}' đang ngừng hoạt động nên không thể phân công HLV.");
        }

        if (coach.FacilityId == targetFacility.Id)
        {
            return new CoachFacilityAssignmentResponse(
                coach.Id,
                coach.UserId,
                coach.User?.FullName ?? string.Empty,
                targetFacility.Id,
                targetFacility.Name,
                coach.Status && (coach.User?.Status ?? true));
        }

        var nowUtc = _timeProvider.GetUtcNow();
        if (coach.FacilityId.HasValue &&
            await catalog.CoachHasFutureActiveClassesAtFacilityAsync(coach.Id, coach.FacilityId.Value, nowUtc, cancellationToken))
        {
            throw new ConflictException(
                "Không thể chuyển cơ sở cho huấn luyện viên vì vẫn còn lớp học (đã duyệt hoặc chờ duyệt) sắp diễn ra tại cơ sở cũ.");
        }

        var assignedActiveSports = await coachSports.GetAssignedSportsAsync(
            coach.Id,
            includeInactiveSports: false,
            cancellationToken);

        if (assignedActiveSports.Count > 0)
        {
            var offeredAtTarget = await catalog.GetActiveFacilitySportIdsAsync(targetFacility.Id, cancellationToken);
            var incompatible = assignedActiveSports
                .Where(s => !offeredAtTarget.Contains(s.Id))
                .Select(s => s.Name)
                .ToArray();

            if (incompatible.Length > 0)
            {
                throw new ConflictException(
                    $"Không thể chuyển huấn luyện viên sang cơ sở '{targetFacility.Name}' vì cơ sở này chưa tổ chức các bộ môn: {string.Join(", ", incompatible)}. Hãy bật bộ môn tại cơ sở mới hoặc gỡ chuyên môn tương ứng trước.");
            }
        }

        coach.FacilityId = targetFacility.Id;
        await catalog.SaveChangesAsync(cancellationToken);

        return new CoachFacilityAssignmentResponse(
            coach.Id,
            coach.UserId,
            coach.User?.FullName ?? string.Empty,
            targetFacility.Id,
            targetFacility.Name,
            coach.Status && (coach.User?.Status ?? true));
    }

    private async Task EnsureSportsValidAndOfferedAtFacilityAsync(
        Facility facility,
        Guid[] sportIds,
        CancellationToken cancellationToken)
    {
        if (sportIds.Length == 0)
        {
            return;
        }

        var activeSports = await sports.GetByIdsAsync(sportIds, includeInactive: false, cancellationToken);
        if (activeSports.Count != sportIds.Length)
        {
            throw new NotFoundException("Một hoặc nhiều bộ môn gán cho phòng không tồn tại hoặc đã ngừng hoạt động.");
        }

        var offeredSportIds = await catalog.GetActiveFacilitySportIdsAsync(facility.Id, cancellationToken);
        var notOffered = activeSports
            .Where(s => !offeredSportIds.Contains(s.Id))
            .Select(s => s.Name)
            .ToArray();

        if (notOffered.Length > 0)
        {
            throw new ConflictException(
                $"Bộ môn chưa được đăng ký tổ chức tại cơ sở '{facility.Name}': {string.Join(", ", notOffered)}.");
        }
    }

    private static string NormalizeRequiredRoomName(string? name)
    {
        var trimmed = name?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            throw new ArgumentException("Tên phòng tập không được để trống.");
        }

        if (trimmed.Length > 100)
        {
            throw new ArgumentException("Tên phòng tập không được vượt quá 100 ký tự.");
        }

        return trimmed;
    }

    private static void ValidateMaxCapacity(int maxCapacity)
    {
        if (maxCapacity <= 0)
        {
            throw new ArgumentException("Sức chứa tối đa của phòng phải lớn hơn 0.");
        }

        if (maxCapacity > 500)
        {
            throw new ArgumentException("Sức chứa tối đa của phòng không hợp lệ (tối đa 500 người).");
        }
    }

    private static string NormalizeRoomType(string? roomType)
    {
        if (string.IsNullOrWhiteSpace(roomType))
        {
            return RoomTypes.General;
        }

        var normalized = RoomTypes.Normalize(roomType);
        if (!RoomTypes.IsSupported(normalized))
        {
            throw new ArgumentException(
                $"Loại phòng không hợp lệ. Chỉ chấp nhận: {string.Join(", ", RoomTypes.All.Select(x => x.Value))}.");
        }

        return normalized!;
    }

    private static Guid[] NormalizeSportIds(Guid? sportId, IReadOnlyList<Guid>? sportIds)
    {
        var combined = new List<Guid>();
        if (sportId.HasValue)
        {
            if (sportId.Value == Guid.Empty)
                throw new ArgumentException("SportId không hợp lệ.");
            combined.Add(sportId.Value);
        }

        if (sportIds is not null)
        {
            foreach (var id in sportIds)
            {
                if (id == Guid.Empty)
                    throw new ArgumentException("Danh sách SportIds chứa giá trị không hợp lệ.");
                combined.Add(id);
            }
        }

        return combined.Distinct().ToArray();
    }

    private static Guid? ResolvePrimarySportId(Guid? requestedSportId, Guid[] normalizedSportIds)
    {
        if (normalizedSportIds.Length == 0)
            return null;
        if (normalizedSportIds.Length == 1)
            return normalizedSportIds[0];
        if (requestedSportId.HasValue && normalizedSportIds.Contains(requestedSportId.Value))
            return requestedSportId.Value;
        return null;
    }

    private static RoomResponse MapRoom(Room room, string facilityName)
    {
        var linkedSports = new Dictionary<Guid, RoomSportSummary>();
        if (room.RoomSports is { Count: > 0 })
        {
            foreach (var rs in room.RoomSports)
            {
                if (rs.Sport is not null)
                {
                    linkedSports[rs.SportId] = new RoomSportSummary(rs.Sport.Id, rs.Sport.Name, rs.Sport.Status);
                }
            }
        }

        if (room.SportId.HasValue && room.Sport is not null && !linkedSports.ContainsKey(room.SportId.Value))
        {
            linkedSports[room.SportId.Value] = new RoomSportSummary(room.Sport.Id, room.Sport.Name, room.Sport.Status);
        }

        var sportSummaries = linkedSports.Values
            .OrderBy(s => s.Name, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        var isMultiPurpose = sportSummaries.Length == 0 && !room.SportId.HasValue;
        var primarySportName = room.Sport?.Name
            ?? (room.SportId.HasValue && linkedSports.TryGetValue(room.SportId.Value, out var summary)
                ? summary.Name
                : null);

        return new RoomResponse(
            room.Id,
            room.FacilityId,
            room.Facility?.Name ?? facilityName,
            room.Name,
            room.MaxCapacity,
            room.RoomType,
            room.SportId,
            primarySportName,
            sportSummaries,
            isMultiPurpose,
            room.Status,
            room.CreatedAt);
    }
}
