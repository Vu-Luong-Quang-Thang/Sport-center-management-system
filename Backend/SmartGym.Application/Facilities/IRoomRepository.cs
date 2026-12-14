using SmartGym.Domain.Entities;

namespace SmartGym.Application.Facilities;

public interface IRoomRepository
{
    Task<Facility?> GetFacilityAsync(Guid facilityId, bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Room>> GetRoomsByFacilityAsync(Guid facilityId, bool includeInactive = false, Guid? sportId = null, CancellationToken cancellationToken = default);
    Task<Room?> GetRoomByIdAsync(Guid facilityId, Guid roomId, bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<bool> RoomNameExistsAsync(Guid facilityId, string normalizedLowerName, Guid? excludeRoomId = null, CancellationToken cancellationToken = default);
    Task<bool> RoomHasFutureActiveClassesAsync(Guid roomId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
    Task<bool> RoomHasAnyClassesAsync(Guid roomId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Sport>> GetSportsByIdsAsync(IReadOnlyCollection<Guid> sportIds, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Sport>> GetAllSportsAsync(bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Guid>> GetAssignedFacilitySportIdsAsync(Guid facilityId, CancellationToken cancellationToken = default);
    Task ReplaceFacilitySportsAsync(Guid facilityId, IReadOnlyCollection<Guid> sportIds, CancellationToken cancellationToken = default);
    Task<bool> FacilitySportHasFutureActiveClassesAsync(Guid facilityId, Guid sportId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Coach>> GetCoachesByFacilityAsync(Guid facilityId, Guid? sportId = null, bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<Coach?> GetCoachForUpdateAsync(Guid coachId, CancellationToken cancellationToken = default);
    Task<bool> CoachHasFutureActiveClassesAtOtherFacilityAsync(Guid coachId, Guid newFacilityId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
    Task AddRoomAsync(Room room, IReadOnlyCollection<Guid> sportIds, CancellationToken cancellationToken = default);
    Task UpdateRoomSportsAsync(Room room, IReadOnlyCollection<Guid> sportIds, CancellationToken cancellationToken = default);
    Task DeleteRoomAsync(Room room, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}

