using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Sports;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Catalog;

public sealed class SportRepository(SmartGymDbContext dbContext) : ISportRepository
{
    public async Task<IReadOnlyList<Sport>> GetAllAsync(
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Sports.AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(x => x.Status);
        }

        return await query
            .OrderBy(x => x.Name)
            .ToListAsync(cancellationToken);
    }

    public Task<Sport?> GetByIdAsync(
        Guid id,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Sports.AsQueryable();
        if (!includeInactive)
        {
            query = query.Where(x => x.Status);
        }

        return query.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
    }

    public async Task<IReadOnlyList<Sport>> GetByIdsAsync(
        IReadOnlyCollection<Guid> ids,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var query = dbContext.Sports.AsNoTracking().Where(x => ids.Contains(x.Id));
        if (!includeInactive)
        {
            query = query.Where(x => x.Status);
        }

        return await query.ToListAsync(cancellationToken);
    }

    public Task<bool> NameExistsAsync(
        string normalizedLowerName,
        Guid? excludeSportId = null,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Sports
            .AsNoTracking()
            .Where(x => x.Name.ToLower() == normalizedLowerName);

        if (excludeSportId is not null)
        {
            query = query.Where(x => x.Id != excludeSportId.Value);
        }

        return query.AnyAsync(cancellationToken);
    }

    public Task<bool> HasFutureActiveClassesAsync(
        Guid sportId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        return dbContext.Classes
            .AsNoTracking()
            .AnyAsync(
                x => x.SportId == sportId
                    && x.Status
                    && x.ScheduleTime > nowUtc
                    && x.ApprovalStatus.ToLower() != "rejected",
                cancellationToken);
    }

    public async Task<bool> HasAnyReferencesAsync(
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        if (await dbContext.Classes.AsNoTracking().AnyAsync(x => x.SportId == sportId, cancellationToken))
            return true;
        if (await dbContext.PackageSports.AsNoTracking().AnyAsync(x => x.SportId == sportId, cancellationToken))
            return true;
        if (await dbContext.SubscriptionSports.AsNoTracking().AnyAsync(x => x.SportId == sportId, cancellationToken))
            return true;
        if (await dbContext.Subscriptions.AsNoTracking().AnyAsync(x => x.SportId == sportId, cancellationToken))
            return true;
        if (await dbContext.CoachSports.AsNoTracking().AnyAsync(x => x.SportId == sportId, cancellationToken))
            return true;

        return false;
    }

    public async Task<IReadOnlyList<Package>> GetActiveSportPackagesAsync(
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        var packageIds = dbContext.PackageSports
            .AsNoTracking()
            .Where(ps => ps.SportId == sportId)
            .Select(ps => ps.PackageId);

        return await dbContext.Packages
            .AsNoTracking()
            .Where(p => p.Status && p.PackageType.ToLower() == "sport" && packageIds.Contains(p.Id))
            .OrderBy(p => p.MonthlyPrice ?? p.YearlyPrice ?? 0m)
            .ThenBy(p => p.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task AddAsync(Sport sport, CancellationToken cancellationToken = default)
    {
        await dbContext.Sports.AddAsync(sport, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        dbContext.SaveChangesAsync(cancellationToken);

    public async Task DeleteAsync(Sport sport, CancellationToken cancellationToken = default)
    {
        dbContext.Sports.Remove(sport);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
