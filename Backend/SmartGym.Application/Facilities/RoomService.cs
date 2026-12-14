using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Facilities;

public sealed class RoomService(
    IRoomRepository repository,
    TimeProvider? timeProvider = null) : IRoomService
{
    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;

    public CatalogOptionsResponse GetCatalogOptions() => new(
        TrainingGoals.All,
        TrainingLevels.All,
        ClassTypes.All,
        RoomTypes.All,
        PackageFacilityScopes.All,
        SubscriptionChangeTypes.All,
        InvoiceTypes.All);

    public async Task<IReadOnlyList<RoomResponse>> GetRoomsByFacilityAsync(
        Guid facilityId,
        bool includeInactive = false,
        Guid? sportId = null,
        CancellationToken cancellationToken = default)
    {
        var facility = await repository.GetFacilityAsync(facilityId, includeInactive, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        var rooms = await repository.GetRoomsByFacilityAsync(facilityId, includeInactive, sportId, cancellationToken);
        return rooms.Select(r => MapRoom(r, facility.Name)).ToArray();
    }

    public async Task<RoomResponse> CreateRoomAsync(
        Guid facilityId,
        RoomWriteRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var facility = await repository.GetFacilityAsync(facilityId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        var name = NormalizeRequiredRoomName(request.Name);
        if (request.MaxCapacity <= 0 || request.MaxCapacity > 500)
            throw new ArgumentException("Sức chứa tối đa của phòng phải từ 1 đến 500 người.");

        var roomType = NormalizeRoomType(request.RoomType);
        if (await repository.RoomNameExistsAsync(facilityId, name.ToLowerInvariant(), excludeRoomId: null, cancellationToken))
            throw new ConflictException($"Phòng '{name}' đã tồn tại tại cơ sở '{facility.Name}'.");

        var sportIds = await ValidateSportIdsAsync(request.SportIds, cancellationToken);

        var room = new Room
        {
            Id = Guid.NewGuid(),
            FacilityId = facilityId,
            SportId = sportIds.Count == 1 ? sportIds[0] : null,
            Name = name,
            MaxCapacity = request.MaxCapacity,
            RoomType = roomType,
            Status = request.IsActive ?? true,
            CreatedAt = _timeProvider.GetUtcNow()
        };

        await repository.AddRoomAsync(room, sportIds, cancellationToken);
        var created = await repository.GetRoomByIdAsync(facilityId, room.Id, includeInactive: true, cancellationToken) ?? room;
        return MapRoom(created, facility.Name);
    }

    public async Task<RoomResponse> UpdateRoomAsync(
        Guid facilityId,
        Guid roomId,
        RoomWriteRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var facility = await repository.GetFacilityAsync(facilityId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        var room = await repository.GetRoomByIdAsync(facilityId, roomId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy phòng tập tại cơ sở này.");

        var name = NormalizeRequiredRoomName(request.Name);
        if (request.MaxCapacity <= 0 || request.MaxCapacity > 500)
            throw new ArgumentException("Sức chứa tối đa của phòng phải từ 1 đến 500 người.");

        var roomType = NormalizeRoomType(request.RoomType ?? room.RoomType);
        if (await repository.RoomNameExistsAsync(facilityId, name.ToLowerInvariant(), excludeRoomId: roomId, cancellationToken))
            throw new ConflictException($"Phòng '{name}' đã tồn tại tại cơ sở '{facility.Name}'.");

        var nextStatus = request.IsActive ?? room.Status;
        if (room.Status && !nextStatus)
        {
            if (await repository.RoomHasFutureActiveClassesAsync(roomId, _timeProvider.GetUtcNow(), cancellationToken))
                throw new ConflictException("Không thể ngừng hoạt động phòng tập vì vẫn còn lớp học sắp diễn ra tại phòng này.");
        }

        room.Name = name;
        room.MaxCapacity = request.MaxCapacity;
        room.RoomType = roomType;
        room.Status = nextStatus;

        if (request.SportIds is not null)
        {
            var sportIds = await ValidateSportIdsAsync(request.SportIds, cancellationToken);
            room.SportId = sportIds.Count == 1 ? sportIds[0] : null;
            await repository.UpdateRoomSportsAsync(room, sportIds, cancellationToken);
        }
        else
        {
            await repository.SaveChangesAsync(cancellationToken);
        }

        var updated = await repository.GetRoomByIdAsync(facilityId, roomId, includeInactive: true, cancellationToken) ?? room;
        return MapRoom(updated, facility.Name);
    }

    public async Task<RoomDeleteResult> DeleteRoomAsync(
        Guid facilityId,
        Guid roomId,
        CancellationToken cancellationToken = default)
    {
        var room = await repository.GetRoomByIdAsync(facilityId, roomId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy phòng tập tại cơ sở này.");

        if (await repository.RoomHasFutureActiveClassesAsync(roomId, _timeProvider.GetUtcNow(), cancellationToken))
            throw new ConflictException("Không thể xóa hoặc vô hiệu hóa phòng tập vì vẫn còn lớp học sắp diễn ra tại đây.");

        if (await repository.RoomHasAnyClassesAsync(roomId, cancellationToken))
        {
            if (room.Status)
            {
                room.Status = false;
                await repository.SaveChangesAsync(cancellationToken);
            }
            return new RoomDeleteResult(room.Id, SoftDisabled: true);
        }

        await repository.DeleteRoomAsync(room, cancellationToken);
        return new RoomDeleteResult(room.Id, SoftDisabled: false);
    }

    public async Task<FacilitySportsResponse> GetFacilitySportsAsync(
        Guid facilityId,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var facility = await repository.GetFacilityAsync(facilityId, includeInactive, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        var allSports = await repository.GetAllSportsAsync(includeInactive, cancellationToken);
        var assignedIds = (await repository.GetAssignedFacilitySportIdsAsync(facilityId, cancellationToken)).ToHashSet();

        var items = allSports.Select(s => new FacilitySportItemResponse(
            s.Id,
            s.Name,
            s.Description,
            s.Status,
            s.SupportsPrivateClass,
            s.RequiresPrivateClass,
            assignedIds.Contains(s.Id))).ToArray();

        return new FacilitySportsResponse(facility.Id, facility.Name, items);
    }

    public async Task<FacilitySportsResponse> ReplaceFacilitySportsAsync(
        Guid facilityId,
        UpdateFacilitySportsRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var facility = await repository.GetFacilityAsync(facilityId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        var desiredIds = await ValidateSportIdsAsync(request.SportIds, cancellationToken);
        var currentIds = await repository.GetAssignedFacilitySportIdsAsync(facilityId, cancellationToken);
        var removedIds = currentIds.Except(desiredIds).ToArray();
        var nowUtc = _timeProvider.GetUtcNow();

        foreach (var removedSportId in removedIds)
        {
            if (await repository.FacilitySportHasFutureActiveClassesAsync(facilityId, removedSportId, nowUtc, cancellationToken))
                throw new ConflictException("Không thể gỡ bộ môn khỏi cơ sở vì vẫn còn lớp học sắp diễn ra ở bộ môn này.");
        }

        await repository.ReplaceFacilitySportsAsync(facilityId, desiredIds, cancellationToken);
        return await GetFacilitySportsAsync(facilityId, includeInactive: true, cancellationToken);
    }

    public async Task<IReadOnlyList<FacilityCoachSummaryResponse>> GetCoachesByFacilityAsync(
        Guid facilityId,
        Guid? sportId = null,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var facility = await repository.GetFacilityAsync(facilityId, includeInactive, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở.");

        var coaches = await repository.GetCoachesByFacilityAsync(facilityId, sportId, includeInactive, cancellationToken);
        return coaches.Select(c => MapCoach(c, facility.Name)).ToArray();
    }

    public async Task<FacilityCoachSummaryResponse> AssignCoachFacilityAsync(
        Guid coachId,
        AssignCoachFacilityRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var facility = await repository.GetFacilityAsync(request.FacilityId, includeInactive: false, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở đang hoạt động.");

        var coach = await repository.GetCoachForUpdateAsync(coachId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy huấn luyện viên.");

        if (coach.FacilityId != facility.Id)
        {
            var hasConflict = await repository.CoachHasFutureActiveClassesAtOtherFacilityAsync(
                coachId,
                facility.Id,
                _timeProvider.GetUtcNow(),
                cancellationToken);

            if (hasConflict)
                throw new ConflictException("Không thể chuyển cơ sở trực thuộc vì HLV vẫn còn lớp học sắp diễn ra tại cơ sở cũ.");

            coach.FacilityId = facility.Id;
            await repository.SaveChangesAsync(cancellationToken);
        }

        return MapCoach(coach, facility.Name);
    }

    private async Task<List<Guid>> ValidateSportIdsAsync(
        IReadOnlyList<Guid>? sportIds,
        CancellationToken cancellationToken)
    {
        var distinct = (sportIds ?? []).Where(id => id != Guid.Empty).Distinct().ToList();
        if (distinct.Count == 0)
            return distinct;

        var existing = await repository.GetSportsByIdsAsync(distinct, cancellationToken);
        if (existing.Count != distinct.Count)
            throw new NotFoundException("Một hoặc nhiều bộ môn được chọn không tồn tại.");

        return distinct;
    }

    private static string NormalizeRequiredRoomName(string? name)
    {
        var trimmed = name?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
            throw new ArgumentException("Tên phòng tập không được để trống.");
        if (trimmed.Length > 100)
            throw new ArgumentException("Tên phòng tập không được vượt quá 100 ký tự.");
        return trimmed;
    }

    private static string NormalizeRoomType(string? roomType)
    {
        if (string.IsNullOrWhiteSpace(roomType))
            return RoomTypes.General;
        var normalized = RoomTypes.Normalize(roomType);
        if (!RoomTypes.IsSupported(normalized))
            throw new ArgumentException("Loại phòng không hợp lệ (chỉ chấp nhận: general, studio, pool, court, private).");
        return normalized!;
    }

    private static RoomResponse MapRoom(Room room, string facilityName)
    {
        var sports = room.RoomSports
            .Where(rs => rs.Sport is not null)
            .Select(rs => new RoomSportItemResponse(rs.Sport.Id, rs.Sport.Name, rs.Sport.Status))
            .OrderBy(s => s.Name)
            .ToArray();

        return new RoomResponse(
            room.Id,
            room.FacilityId,
            room.Facility?.Name ?? facilityName,
            room.Name,
            room.MaxCapacity,
            room.RoomType,
            room.Status,
            sports);
    }

    private static FacilityCoachSummaryResponse MapCoach(Coach coach, string? fallbackFacilityName)
    {
        var sportIds = coach.User is null
            ? []
            : Array.Empty<Guid>();

        return new FacilityCoachSummaryResponse(
            coach.Id,
            coach.UserId,
            coach.User?.FullName ?? string.Empty,
            coach.User?.Email,
            coach.Specialty,
            coach.ExperienceYears,
            coach.Status && (coach.User?.Status ?? true),
            coach.FacilityId,
            coach.Facility?.Name ?? fallbackFacilityName,
            sportIds);
    }
}

