using SmartGym.Domain.Entities;

namespace SmartGym.Application.Memberships;

public interface IPackageRepository
{
    Task<IReadOnlyList<Package>> GetActiveAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Package>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<Package?> GetByIdAsync(string id, bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<bool> HasSubscriptionsAsync(string packageId, CancellationToken cancellationToken = default);
    Task AddAsync(Package package, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
    Task DeleteAsync(Package package, CancellationToken cancellationToken = default);
}
