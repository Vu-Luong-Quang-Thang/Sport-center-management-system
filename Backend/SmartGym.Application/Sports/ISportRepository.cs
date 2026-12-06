using SmartGym.Domain.Entities;

namespace SmartGym.Application.Sports;

public interface ISportRepository
{
    Task<IReadOnlyList<Sport>> GetAllAsync(bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<Sport?> GetByIdAsync(Guid id, bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Sport>> GetByIdsAsync(IReadOnlyCollection<Guid> ids, bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<bool> NameExistsAsync(string normalizedLowerName, Guid? excludeSportId = null, CancellationToken cancellationToken = default);
    Task<bool> HasFutureActiveClassesAsync(Guid sportId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
    Task<bool> HasAnyReferencesAsync(Guid sportId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Package>> GetActiveSportPackagesAsync(Guid sportId, CancellationToken cancellationToken = default);
    Task AddAsync(Sport sport, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
    Task DeleteAsync(Sport sport, CancellationToken cancellationToken = default);
}
