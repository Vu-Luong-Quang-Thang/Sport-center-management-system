using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Facilities;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Catalog;

public sealed class FacilityCatalogRepository(SmartGymDbContext dbContext) : IFacilityCatalogRepository
{
    public async Task<IReadOnlyList<Room>> GetRoomsByFacilityAsync(
        Guid facilityId,
        Guid? sportId = null,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Rooms
            .AsNoTracking()
            .Include(r => r.Facility)
            .Include(r => r.Sport)
            .Include(r => r.RoomSports)
                .ThenInclude(rs => rs.Sport)
            .Where(r => r.FacilityId == facilityId);

        if (!includeInactive)
        {
            query = query.Where(r => r.Status);
        }

        if (sportId.HasValue)
        {
            var targetSportId = sportId.Value;
            query = query.Where(r =>
                r.SportId == targetSportId
                || r.RoomSports.Any(rs => rs.SportId == targetSportId)
                || (r.SportId == null && !r.RoomSports.Any()));
        }

        return await query
            .OrderBy(r => r.Name)
            .ToListAsync(cancellationToken);
    }

    public Task<Room?> GetRoomByIdAsync(
        Guid facilityId,
        Guid roomId,
        bool includeInactive = true,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Rooms
            .Include(r => r.Facility)
            .Include(r => r.Sport)
            .Include(r => r.RoomSports)
                .ThenInclude(rs => rs.Sport)
            .Where(r => r.FacilityId == facilityId && r.Id == roomId);

        if (!includeInactive)
        {
            query = query.Where(r => r.Status);
        }

        return query.FirstOrDefaultAsync(cancellationToken);
    }

    public Task<bool> RoomNameExistsAsync(
        Guid facilityId,
        string normalizedLowerName,
        Guid? excludeRoomId = null,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Rooms
            .AsNoTracking()
            .Where(r => r.FacilityId == facilityId && r.Name.ToLower() == normalizedLowerName);

        if (excludeRoomId.HasValue)
        {
            query = query.Where(r => r.Id != excludeRoomId.Value);
        }

        return query.AnyAsync(cancellationToken);
    }

    public async Task<int?> GetMaxFutureActiveClassCapacityInRoomAsync(
        Guid roomId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        var capacities = await dbContext.Classes
            .AsNoTracking()
            .Where(c => c.RoomId == roomId
                && c.Status
                && c.ScheduleTime > nowUtc
                && c.ApprovalStatus != "rejected")
            .Select(c => (int?)c.Capacity)
            .ToListAsync(cancellationToken);

        return capacities.Max();
    }

    public Task<bool> HasFutureActiveClassesInRoomAsync(
        Guid roomId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        return dbContext.Classes
            .AsNoTracking()
            .AnyAsync(
                c => c.RoomId == roomId
                    && c.Status
                    && c.ScheduleTime > nowUtc
                    && c.ApprovalStatus != "rejected",
                cancellationToken);
    }

    public async Task<IReadOnlyList<Guid>> GetFutureActiveClassSportIdsInRoomAsync(
        Guid roomId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        var sportIds = await dbContext.Classes
            .AsNoTracking()
            .Where(c => c.RoomId == roomId
                && c.Status
                && c.ScheduleTime > nowUtc
                && c.ApprovalStatus != "rejected"
                && c.SportId != null)
            .Select(c => c.SportId!.Value)
            .Distinct()
            .ToListAsync(cancellationToken);

        return sportIds;
    }

    public Task<bool> HasAnyClassReferencesInRoomAsync(
        Guid roomId,
        CancellationToken cancellationToken = default)
    {
        return dbContext.Classes
            .AsNoTracking()
            .AnyAsync(c => c.RoomId == roomId, cancellationToken);
    }

    public async Task AddRoomAsync(
        Room room,
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default)
    {
        await dbContext.Rooms.AddAsync(room, cancellationToken);

        foreach (var sportId in sportIds.Distinct())
        {
            await dbContext.RoomSports.AddAsync(
                new RoomSport { RoomId = room.Id, SportId = sportId },
                cancellationToken);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateRoomSportsAsync(
        Room room,
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default)
    {
        var desired = sportIds.ToHashSet();
        var existing = await dbContext.RoomSports
            .Where(rs => rs.RoomId == room.Id)
            .ToListAsync(cancellationToken);

        var toRemove = existing.Where(rs => !desired.Contains(rs.SportId)).ToList();
        if (toRemove.Count > 0)
        {
            dbContext.RoomSports.RemoveRange(toRemove);
        }

        var existingSportIds = existing.Select(rs => rs.SportId).ToHashSet();
        var toAdd = desired
            .Where(sid => !existingSportIds.Contains(sid))
            .Select(sid => new RoomSport { RoomId = room.Id, SportId = sid })
            .ToList();

        if (toAdd.Count > 0)
        {
            await dbContext.RoomSports.AddRangeAsync(toAdd, cancellationToken);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteRoomAsync(Room room, CancellationToken cancellationToken = default)
    {
        dbContext.Rooms.Remove(room);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<FacilitySport>> GetFacilitySportsAsync(
        Guid facilityId,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.FacilitySports
            .AsNoTracking()
            .Include(fs => fs.Sport)
            .Where(fs => fs.FacilityId == facilityId);

        if (!includeInactive)
        {
            query = query.Where(fs => fs.Status && fs.Sport.Status);
        }

        return await query
            .OrderBy(fs => fs.Sport.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlySet<Guid>> GetActiveFacilitySportIdsAsync(
        Guid facilityId,
        CancellationToken cancellationToken = default)
    {
        var ids = await dbContext.FacilitySports
            .AsNoTracking()
            .Where(fs => fs.FacilityId == facilityId && fs.Status && fs.Sport.Status)
            .Select(fs => fs.SportId)
            .ToListAsync(cancellationToken);

        return ids.ToHashSet();
    }

    public Task<bool> HasFutureActiveClassesAtFacilitySportAsync(
        Guid facilityId,
        Guid sportId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        return dbContext.Classes
            .AsNoTracking()
            .AnyAsync(
                c => c.FacilityId == facilityId
                    && c.SportId == sportId
                    && c.Status
                    && c.ScheduleTime > nowUtc
                    && c.ApprovalStatus != "rejected",
                cancellationToken);
    }

    public Task<bool> HasActiveCoachesTeachingSportAtFacilityAsync(
        Guid facilityId,
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        return dbContext.CoachSports
            .AsNoTracking()
            .AnyAsync(
                cs => cs.SportId == sportId
                    && cs.Coach.FacilityId == facilityId
                    && cs.Coach.Status
                    && cs.Coach.User.Status,
                cancellationToken);
    }

    public Task<bool> HasActiveRoomsRestrictedToSportAtFacilityAsync(
        Guid facilityId,
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        return dbContext.Rooms
            .AsNoTracking()
            .AnyAsync(
                r => r.FacilityId == facilityId
                    && r.Status
                    && (r.SportId == sportId || r.RoomSports.Any(rs => rs.SportId == sportId)),
                cancellationToken);
    }

    public async Task ReplaceFacilitySportsAsync(
        Guid facilityId,
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default)
    {
        var desired = sportIds.ToHashSet();
        var existing = await dbContext.FacilitySports
            .Where(fs => fs.FacilityId == facilityId)
            .ToListAsync(cancellationToken);

        var toRemove = existing.Where(fs => !desired.Contains(fs.SportId)).ToList();
        if (toRemove.Count > 0)
        {
            dbContext.FacilitySports.RemoveRange(toRemove);
        }

        foreach (var kept in existing.Where(fs => desired.Contains(fs.SportId)))
        {
            kept.Status = true;
        }

        var existingSportIds = existing.Select(fs => fs.SportId).ToHashSet();
        var toAdd = desired
            .Where(sid => !existingSportIds.Contains(sid))
            .Select(sid => new FacilitySport
            {
                FacilityId = facilityId,
                SportId = sid,
                Status = true,
                CreatedAt = DateTimeOffset.UtcNow
            })
            .ToList();

        if (toAdd.Count > 0)
        {
            await dbContext.FacilitySports.AddRangeAsync(toAdd, cancellationToken);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Coach>> GetCoachesByFacilityAsync(
        Guid facilityId,
        Guid? sportId = null,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Coaches
            .AsNoTracking()
            .Include(c => c.User)
            .Include(c => c.Facility)
            .Where(c => c.FacilityId == facilityId);

        if (!includeInactive)
        {
            query = query.Where(c => c.Status && c.User.Status);
        }

        if (sportId.HasValue)
        {
            var targetSportId = sportId.Value;
            var qualifiedCoachIds = dbContext.CoachSports
                .AsNoTracking()
                .Where(cs => cs.SportId == targetSportId)
                .Select(cs => cs.CoachId);
            query = query.Where(c => qualifiedCoachIds.Contains(c.Id));
        }

        return await query
            .OrderBy(c => c.User.FullName)
            .ToListAsync(cancellationToken);
    }

    public Task<Coach?> GetCoachTrackedByIdAsync(
        Guid coachId,
        CancellationToken cancellationToken = default)
    {
        return dbContext.Coaches
            .Include(c => c.User)
            .Include(c => c.Facility)
            .FirstOrDefaultAsync(c => c.Id == coachId, cancellationToken);
    }

    public Task<bool> CoachHasFutureActiveClassesAtFacilityAsync(
        Guid coachId,
        Guid facilityId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        return dbContext.Classes
            .AsNoTracking()
            .AnyAsync(
                c => c.CoachId == coachId
                    && c.FacilityId == facilityId
                    && c.Status
                    && c.ScheduleTime > nowUtc
                    && c.ApprovalStatus != "rejected",
                cancellationToken);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        dbContext.SaveChangesAsync(cancellationToken);
}
