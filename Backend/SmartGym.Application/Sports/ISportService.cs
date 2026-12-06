namespace SmartGym.Application.Sports;

public interface ISportService
{
    Task<IReadOnlyList<SportResponse>> GetSportsAsync(bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<SportResponse> GetSportAsync(Guid id, bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<SportPricingResponse> GetSportPricingAsync(Guid sportId, CancellationToken cancellationToken = default);
    Task<SportResponse> CreateSportAsync(SportWriteRequest request, CancellationToken cancellationToken = default);
    Task<SportResponse> UpdateSportAsync(Guid id, SportWriteRequest request, CancellationToken cancellationToken = default);
    Task<SportResponse> DeactivateSportAsync(Guid id, CancellationToken cancellationToken = default);
    Task<SportResponse> ReactivateSportAsync(Guid id, CancellationToken cancellationToken = default);
    Task<SportDeleteResult> DeleteSportAsync(Guid id, CancellationToken cancellationToken = default);
}
