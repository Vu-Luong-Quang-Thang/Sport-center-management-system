using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Sports;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Catalog;

public sealed class CoachSportRepository(SmartGymDbContext dbContext) : ICoachSportRepository
{
    public Task<Coach?> GetCoachByIdAsync(Guid coachId, CancellationToken cancellationToken = default)
    {
        return dbContext.Coaches
            .AsNoTracking()
            .Include(x => x.User)
            .Include(x => x.Facility)
            .FirstOrDefaultAsync(x => x.Id == coachId, cancellationToken);
    }

    public async Task<IReadOnlyList<Coach>> GetAllCoachesAsync(
        bool includeInactive = false,
        Guid? facilityId = null,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Coaches
            .AsNoTracking()
            .Include(c => c.User)
            .Include(c => c.Facility)
            .AsQueryable();

        if (!includeInactive)
        {
            query = query.Where(c => c.Status && c.User.Status);
        }

        if (facilityId.HasValue)
        {
            query = query.Where(c => c.FacilityId == facilityId.Value);
        }

        return await query
            .OrderBy(c => c.User.FullName)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Sport>> GetAssignedSportsAsync(
        Guid coachId,
        bool includeInactiveSports = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.CoachSports
            .AsNoTracking()
            .Where(x => x.CoachId == coachId)
            .Select(x => x.Sport);

        if (!includeInactiveSports)
        {
            query = query.Where(x => x.Status);
        }

        return await query
            .OrderBy(x => x.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Coach>> GetQualifiedCoachesBySportAsync(
        Guid sportId,
        bool includeInactiveCoaches = false,
        Guid? facilityId = null,
        CancellationToken cancellationToken = default)
    {
        var coachIds = dbContext.CoachSports
            .AsNoTracking()
            .Where(x => x.SportId == sportId)
            .Select(x => x.CoachId);

        var query = dbContext.Coaches
            .AsNoTracking()
            .Include(c => c.User)
            .Include(c => c.Facility)
            .Where(c => coachIds.Contains(c.Id));

        if (!includeInactiveCoaches)
        {
            query = query.Where(c => c.Status && c.User.Status);
        }

        if (facilityId.HasValue)
        {
            query = query.Where(c => c.FacilityId == facilityId.Value);
        }

        return await query
            .OrderBy(c => c.User.FullName)
            .ToListAsync(cancellationToken);
    }

    public Task<bool> IsCoachQualifiedAsync(
        Guid coachId,
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        return dbContext.CoachSports
            .AsNoTracking()
            .AnyAsync(
                x => x.CoachId == coachId
                    && x.SportId == sportId
                    && x.Coach.Status
                    && x.Coach.User.Status
                    && x.Sport.Status,
                cancellationToken);
    }

    public Task<bool> HasFutureActiveClassesAsync(
        Guid coachId,
        Guid sportId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        return dbContext.Classes
            .AsNoTracking()
            .AnyAsync(
                x => x.CoachId == coachId
                    && x.SportId == sportId
                    && x.Status
                    && x.ScheduleTime > nowUtc
                    && x.ApprovalStatus != "rejected",
                cancellationToken);
    }

    public async Task ReplaceAssignmentsAsync(
        Guid coachId,
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default)
    {
        var desired = sportIds.ToHashSet();
        var existing = await dbContext.CoachSports
            .Where(x => x.CoachId == coachId)
            .ToListAsync(cancellationToken);

        var toRemove = existing.Where(x => !desired.Contains(x.SportId)).ToList();
        if (toRemove.Count > 0)
        {
            dbContext.CoachSports.RemoveRange(toRemove);
        }

        var existingSportIds = existing.Select(x => x.SportId).ToHashSet();
        var toAdd = desired
            .Where(sportId => !existingSportIds.Contains(sportId))
            .Select(sportId => new CoachSport { CoachId = coachId, SportId = sportId })
            .ToList();

        if (toAdd.Count > 0)
        {
            await dbContext.CoachSports.AddRangeAsync(toAdd, cancellationToken);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task AddAssignmentAsync(
        Guid coachId,
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        var exists = await dbContext.CoachSports
            .AnyAsync(x => x.CoachId == coachId && x.SportId == sportId, cancellationToken);

        if (exists)
        {
            return;
        }

        await dbContext.CoachSports.AddAsync(
            new CoachSport { CoachId = coachId, SportId = sportId },
            cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<bool> RemoveAssignmentAsync(
        Guid coachId,
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        var existing = await dbContext.CoachSports
            .FirstOrDefaultAsync(x => x.CoachId == coachId && x.SportId == sportId, cancellationToken);

        if (existing is null)
        {
            return false;
        }

        dbContext.CoachSports.Remove(existing);
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }
}
