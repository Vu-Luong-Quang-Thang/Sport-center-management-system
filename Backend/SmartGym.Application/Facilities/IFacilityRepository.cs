using SmartGym.Domain.Entities;

namespace SmartGym.Application.Facilities;

public interface IFacilityRepository
{
    Task<IReadOnlyList<Facility>> GetAllAsync(bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<Facility?> GetByIdAsync(Guid id, bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<bool> NameExistsAsync(string normalizedLowerName, Guid? excludeFacilityId = null, CancellationToken cancellationToken = default);
    Task<bool> HasFutureActiveClassesAsync(Guid facilityId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
    Task<bool> HasAnyReferencesAsync(Guid facilityId, CancellationToken cancellationToken = default);
    Task AddAsync(Facility facility, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
    Task DeleteAsync(Facility facility, CancellationToken cancellationToken = default);
}
