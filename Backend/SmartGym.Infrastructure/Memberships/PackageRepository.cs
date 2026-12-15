using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Memberships;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Memberships;

public sealed class PackageRepository(SmartGymDbContext dbContext) : IPackageRepository
{
    public async Task<IReadOnlyList<Package>> GetActiveAsync(CancellationToken cancellationToken = default) =>
        await QueryPackages().Where(x => x.Status).OrderBy(x => x.Name).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Package>> GetAllAsync(CancellationToken cancellationToken = default) =>
        await QueryPackages().OrderBy(x => x.Name).ToListAsync(cancellationToken);

    public Task<Package?> GetByIdAsync(
        string id,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = QueryPackages().Where(x => x.Id == id);
        if (!includeInactive) query = query.Where(x => x.Status);
        return query.FirstOrDefaultAsync(cancellationToken);
    }

    public Task<bool> HasSubscriptionsAsync(string packageId, CancellationToken cancellationToken = default) =>
        dbContext.Subscriptions.AnyAsync(x => x.PackageId == packageId, cancellationToken);

    public async Task AddAsync(Package package, CancellationToken cancellationToken = default)
    {
        await dbContext.Packages.AddAsync(package, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var originalAutoDetect = dbContext.ChangeTracker.AutoDetectChangesEnabled;
        dbContext.ChangeTracker.AutoDetectChangesEnabled = false;
        try
        {
            var trackedPackages = dbContext.ChangeTracker.Entries<Package>()
                .Where(e => e.State != EntityState.Added && e.State != EntityState.Deleted)
                .Select(e => e.Entity)
                .ToArray();

            foreach (var pkg in trackedPackages)
            {
                SyncChildren(
                    pkg.Features,
                    dbContext.ChangeTracker.Entries<PackageFeature>()
                        .Where(e => e.Entity.PackageId == pkg.Id && e.State != EntityState.Deleted)
                        .Select(e => e.Entity)
                        .ToArray());

                SyncChildren(
                    pkg.Benefits,
                    dbContext.ChangeTracker.Entries<MembershipBenefit>()
                        .Where(e => e.Entity.PackageId == pkg.Id && e.State != EntityState.Deleted)
                        .Select(e => e.Entity)
                        .ToArray());

                SyncChildren(
                    pkg.Sports,
                    dbContext.ChangeTracker.Entries<PackageSport>()
                        .Where(e => e.Entity.PackageId == pkg.Id && e.State != EntityState.Deleted)
                        .Select(e => e.Entity)
                        .ToArray());
            }
        }
        finally
        {
            dbContext.ChangeTracker.AutoDetectChangesEnabled = originalAutoDetect;
        }

        return dbContext.SaveChangesAsync(cancellationToken);
    }

    private void SyncChildren<TEntity>(ICollection<TEntity> currentItems, TEntity[] trackedItems)
        where TEntity : class
    {
        var currentSet = new HashSet<TEntity>(currentItems, ReferenceEqualityComparer.Instance);
        foreach (var tracked in trackedItems)
        {
            if (!currentSet.Contains(tracked))
                dbContext.Remove(tracked);
        }

        foreach (var item in currentItems)
        {
            if (dbContext.Entry(item).State == EntityState.Detached)
                dbContext.Add(item);
        }
    }

    public async Task DeleteAsync(Package package, CancellationToken cancellationToken = default)
    {
        dbContext.Packages.Remove(package);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private IQueryable<Package> QueryPackages() => dbContext.Packages
        .Include(x => x.Features)
        .Include(x => x.Benefits)
        .Include(x => x.Sports)
        .AsSplitQuery();
}
