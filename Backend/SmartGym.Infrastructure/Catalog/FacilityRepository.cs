using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Facilities;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Catalog;

public sealed class FacilityRepository(SmartGymDbContext dbContext) : IFacilityRepository
{
    public async Task<IReadOnlyList<Facility>> GetAllAsync(
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Facilities.AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(x => x.Status);
        }

        return await query
            .OrderBy(x => x.Name)
            .ToListAsync(cancellationToken);
    }

    public Task<Facility?> GetByIdAsync(
        Guid id,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Facilities.AsQueryable();
        if (!includeInactive)
        {
            query = query.Where(x => x.Status);
        }

        return query.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
    }

    public Task<bool> NameExistsAsync(
        string normalizedLowerName,
        Guid? excludeFacilityId = null,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Facilities
            .AsNoTracking()
            .Where(x => x.Name.ToLower() == normalizedLowerName);

        if (excludeFacilityId is not null)
        {
            query = query.Where(x => x.Id != excludeFacilityId.Value);
        }

        return query.AnyAsync(cancellationToken);
    }

    public Task<bool> HasFutureActiveClassesAsync(
        Guid facilityId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        return dbContext.Classes
            .AsNoTracking()
            .AnyAsync(
                x => x.FacilityId == facilityId
                    && x.Status
                    && x.ScheduleTime > nowUtc
                    && x.ApprovalStatus != "rejected",
                cancellationToken);
    }

    public async Task<bool> HasAnyReferencesAsync(
        Guid facilityId,
        CancellationToken cancellationToken = default)
    {
        if (await dbContext.Classes.AsNoTracking().AnyAsync(x => x.FacilityId == facilityId, cancellationToken))
            return true;
        if (await dbContext.Subscriptions.AsNoTracking().AnyAsync(x => x.FacilityId == facilityId, cancellationToken))
            return true;
        if (await dbContext.Rooms.AsNoTracking().AnyAsync(x => x.FacilityId == facilityId, cancellationToken))
            return true;
        if (await dbContext.Coaches.AsNoTracking().AnyAsync(x => x.FacilityId == facilityId, cancellationToken))
            return true;

        return false;
    }

    public async Task AddAsync(Facility facility, CancellationToken cancellationToken = default)
    {
        await dbContext.Facilities.AddAsync(facility, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        dbContext.SaveChangesAsync(cancellationToken);

    public async Task DeleteAsync(Facility facility, CancellationToken cancellationToken = default)
    {
        dbContext.Facilities.Remove(facility);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
