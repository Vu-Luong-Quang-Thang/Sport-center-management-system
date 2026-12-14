namespace SmartGym.Application.Facilities;

public interface IRoomService
{
    CatalogOptionsResponse GetCatalogOptions();
    Task<IReadOnlyList<RoomResponse>> GetRoomsByFacilityAsync(Guid facilityId, bool includeInactive = false, Guid? sportId = null, CancellationToken cancellationToken = default);
    Task<RoomResponse> CreateRoomAsync(Guid facilityId, RoomWriteRequest request, CancellationToken cancellationToken = default);
    Task<RoomResponse> UpdateRoomAsync(Guid facilityId, Guid roomId, RoomWriteRequest request, CancellationToken cancellationToken = default);
    Task<RoomDeleteResult> DeleteRoomAsync(Guid facilityId, Guid roomId, CancellationToken cancellationToken = default);
    Task<FacilitySportsResponse> GetFacilitySportsAsync(Guid facilityId, bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<FacilitySportsResponse> ReplaceFacilitySportsAsync(Guid facilityId, UpdateFacilitySportsRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<FacilityCoachSummaryResponse>> GetCoachesByFacilityAsync(Guid facilityId, Guid? sportId = null, bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<FacilityCoachSummaryResponse> AssignCoachFacilityAsync(Guid coachId, AssignCoachFacilityRequest request, CancellationToken cancellationToken = default);
}

