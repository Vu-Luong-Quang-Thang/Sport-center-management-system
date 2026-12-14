using SmartGym.Domain.Entities;

namespace SmartGym.Application.Facilities;

public interface IFacilityCatalogRepository
{
    // ── Facility Rooms ──
    Task<IReadOnlyList<Room>> GetRoomsByFacilityAsync(
        Guid facilityId,
        Guid? sportId = null,
        bool includeInactive = false,
        CancellationToken cancellationToken = default);

    Task<Room?> GetRoomByIdAsync(
        Guid facilityId,
        Guid roomId,
        bool includeInactive = true,
        CancellationToken cancellationToken = default);

    Task<bool> RoomNameExistsAsync(
        Guid facilityId,
        string normalizedLowerName,
        Guid? excludeRoomId = null,
        CancellationToken cancellationToken = default);

    Task<int?> GetMaxFutureActiveClassCapacityInRoomAsync(
        Guid roomId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default);

    Task<bool> HasFutureActiveClassesInRoomAsync(
        Guid roomId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Guid>> GetFutureActiveClassSportIdsInRoomAsync(
        Guid roomId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default);

    Task<bool> HasAnyClassReferencesInRoomAsync(
        Guid roomId,
        CancellationToken cancellationToken = default);

    Task AddRoomAsync(
        Room room,
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default);

    Task UpdateRoomSportsAsync(
        Room room,
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default);

    Task DeleteRoomAsync(Room room, CancellationToken cancellationToken = default);

    // ── Facility Sports ──
    Task<IReadOnlyList<FacilitySport>> GetFacilitySportsAsync(
        Guid facilityId,
        bool includeInactive = false,
        CancellationToken cancellationToken = default);

    Task<IReadOnlySet<Guid>> GetActiveFacilitySportIdsAsync(
        Guid facilityId,
        CancellationToken cancellationToken = default);

    Task<bool> HasFutureActiveClassesAtFacilitySportAsync(
        Guid facilityId,
        Guid sportId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default);

    Task<bool> HasActiveCoachesTeachingSportAtFacilityAsync(
        Guid facilityId,
        Guid sportId,
        CancellationToken cancellationToken = default);

    Task<bool> HasActiveRoomsRestrictedToSportAtFacilityAsync(
        Guid facilityId,
        Guid sportId,
        CancellationToken cancellationToken = default);

    Task ReplaceFacilitySportsAsync(
        Guid facilityId,
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default);

    // ── Facility Coaches & Coach Facility Binding ──
    Task<IReadOnlyList<Coach>> GetCoachesByFacilityAsync(
        Guid facilityId,
        Guid? sportId = null,
        bool includeInactive = false,
        CancellationToken cancellationToken = default);

    Task<Coach?> GetCoachTrackedByIdAsync(
        Guid coachId,
        CancellationToken cancellationToken = default);

    Task<bool> CoachHasFutureActiveClassesAtFacilityAsync(
        Guid coachId,
        Guid facilityId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
