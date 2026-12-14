using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Facilities;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Catalog;

public sealed class RoomRepository(SmartGymDbContext dbContext) : IRoomRepository
{
    public Task<Facility?> GetFacilityAsync(
        Guid facilityId,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Facilities.AsNoTracking();
        if (!includeInactive)
            query = query.Where(f => f.Status);

        return query.FirstOrDefaultAsync(f => f.Id == facilityId, cancellationToken);
    }

    public async Task<IReadOnlyList<Room>> GetRoomsByFacilityAsync(
        Guid facilityId,
        bool includeInactive = false,
        Guid? sportId = null,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Rooms
            .AsNoTracking()
            .Include(r => r.Facility)
            .Include(r => r.RoomSports)
                .ThenInclude(rs => rs.Sport)
            .Where(r => r.FacilityId == facilityId);

        if (!includeInactive)
            query = query.Where(r => r.Status);

        if (sportId.HasValue)
        {
            var targetSportId = sportId.Value;
            // Rooms explicitly mapped to targetSportId OR general/multi-purpose rooms with no sport restriction
            query = query.Where(r =>
                r.RoomSports.Any(rs => rs.SportId == targetSportId)
                || r.SportId == targetSportId
                || (!r.RoomSports.Any() && r.SportId == null));
        }

        return await query
            .OrderBy(r => r.Name)
            .ToListAsync(cancellationToken);
    }

    public Task<Room?> GetRoomByIdAsync(
        Guid facilityId,
        Guid roomId,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Rooms
            .Include(r => r.Facility)
            .Include(r => r.RoomSports)
                .ThenInclude(rs => rs.Sport)
            .Where(r => r.FacilityId == facilityId && r.Id == roomId);

        if (!includeInactive)
            query = query.Where(r => r.Status);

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
            query = query.Where(r => r.Id != excludeRoomId.Value);

        return query.AnyAsync(cancellationToken);
    }

    public Task<bool> RoomHasFutureActiveClassesAsync(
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

    public Task<bool> RoomHasAnyClassesAsync(
        Guid roomId,
        CancellationToken cancellationToken = default)
    {
        return dbContext.Classes
            .AsNoTracking()
            .AnyAsync(c => c.RoomId == roomId, cancellationToken);
    }

    public async Task<IReadOnlyList<Sport>> GetSportsByIdsAsync(
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default)
    {
        return await dbContext.Sports
            .AsNoTracking()
            .Where(s => sportIds.Contains(s.Id))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Sport>> GetAllSportsAsync(
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Sports.AsNoTracking();
        if (!includeInactive)
            query = query.Where(s => s.Status);

        return await query.OrderBy(s => s.Name).ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Guid>> GetAssignedFacilitySportIdsAsync(
        Guid facilityId,
        CancellationToken cancellationToken = default)
    {
        return await dbContext.FacilitySports
            .AsNoTracking()
            .Where(fs => fs.FacilityId == facilityId && fs.Status)
            .Select(fs => fs.SportId)
            .ToListAsync(cancellationToken);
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
            dbContext.FacilitySports.RemoveRange(toRemove);

        var existingIds = existing.Select(fs => fs.SportId).ToHashSet();
        foreach (var item in existing.Where(fs => desired.Contains(fs.SportId) && !fs.Status))
            item.Status = true;

        var toAdd = desired
            .Where(id => !existingIds.Contains(id))
            .Select(id => new FacilitySport
            {
                Id = Guid.NewGuid(),
                FacilityId = facilityId,
                SportId = id,
                Status = true,
                CreatedAt = DateTimeOffset.UtcNow
            })
            .ToList();

        if (toAdd.Count > 0)
            await dbContext.FacilitySports.AddRangeAsync(toAdd, cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public Task<bool> FacilitySportHasFutureActiveClassesAsync(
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
            query = query.Where(c => c.Status && c.User.Status);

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

    public Task<Coach?> GetCoachForUpdateAsync(Guid coachId, CancellationToken cancellationToken = default)
    {
        return dbContext.Coaches
            .Include(c => c.User)
            .Include(c => c.Facility)
            .FirstOrDefaultAsync(c => c.Id == coachId, cancellationToken);
    }

    public Task<bool> CoachHasFutureActiveClassesAtOtherFacilityAsync(
        Guid coachId,
        Guid newFacilityId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        return dbContext.Classes
            .AsNoTracking()
            .AnyAsync(
                c => c.CoachId == coachId
                    && c.FacilityId != null
                    && c.FacilityId != newFacilityId
                    && c.Status
                    && c.ScheduleTime > nowUtc
                    && c.ApprovalStatus != "rejected",
                cancellationToken);
    }

    public async Task AddRoomAsync(
        Room room,
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default)
    {
        await dbContext.Rooms.AddAsync(room, cancellationToken);
        if (sportIds.Count > 0)
        {
            var links = sportIds.Select(sportId => new RoomSport
            {
                Id = Guid.NewGuid(),
                RoomId = room.Id,
                SportId = sportId
            }).ToList();
            await dbContext.RoomSports.AddRangeAsync(links, cancellationToken);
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
            dbContext.RoomSports.RemoveRange(toRemove);

        var existingIds = existing.Select(rs => rs.SportId).ToHashSet();
        var toAdd = desired
            .Where(id => !existingIds.Contains(id))
            .Select(id => new RoomSport
            {
                Id = Guid.NewGuid(),
                RoomId = room.Id,
                SportId = id
            })
            .ToList();

        if (toAdd.Count > 0)
            await dbContext.RoomSports.AddRangeAsync(toAdd, cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteRoomAsync(Room room, CancellationToken cancellationToken = default)
    {
        dbContext.Rooms.Remove(room);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        dbContext.SaveChangesAsync(cancellationToken);
}

