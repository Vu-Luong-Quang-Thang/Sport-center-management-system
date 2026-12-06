namespace SmartGym.Application.Facilities;

public interface IFacilityService
{
    Task<IReadOnlyList<FacilityResponse>> GetFacilitiesAsync(bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<FacilityResponse> GetFacilityAsync(Guid id, bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<FacilityResponse> CreateFacilityAsync(FacilityWriteRequest request, CancellationToken cancellationToken = default);
    Task<FacilityResponse> UpdateFacilityAsync(Guid id, FacilityWriteRequest request, CancellationToken cancellationToken = default);
    Task<FacilityResponse> DeactivateFacilityAsync(Guid id, CancellationToken cancellationToken = default);
    Task<FacilityResponse> ReactivateFacilityAsync(Guid id, CancellationToken cancellationToken = default);
    Task<FacilityDeleteResult> DeleteFacilityAsync(Guid id, CancellationToken cancellationToken = default);
}
