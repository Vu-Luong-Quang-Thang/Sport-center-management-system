using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Classes;
using SmartGym.Domain.Bookings;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Classes;

public sealed class SchedulingReferenceReader(SmartGymDbContext db) : ISchedulingReferenceReader
{
    public Task<SportReference?> GetSportAsync(Guid sportId, CancellationToken cancellationToken = default) =>
        db.Sports.AsNoTracking()
            .Where(s => s.Id == sportId)
            .Select(s => new SportReference(
                s.Id,
                s.Name,
                s.Status,
                s.SupportsPrivateClass,
                s.RequiresPrivateClass))
            .FirstOrDefaultAsync(cancellationToken);

    public Task<FacilityReference?> GetFacilityAsync(Guid facilityId, CancellationToken cancellationToken = default) =>
        db.Facilities.AsNoTracking()
            .Where(f => f.Id == facilityId)
            .Select(f => new FacilityReference(f.Id, f.Name, f.Status))
            .FirstOrDefaultAsync(cancellationToken);

    public Task<CoachReference?> GetCoachAsync(Guid coachId, CancellationToken cancellationToken = default) =>
        db.Coaches.AsNoTracking()
            .Where(c => c.Id == coachId)
            .Select(c => new CoachReference(
                c.Id,
                c.UserId,
                c.User != null ? c.User.FullName : "Coach",
                c.Status,
                c.FacilityId))
            .FirstOrDefaultAsync(cancellationToken);

    public Task<CoachReference?> GetCoachByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) =>
        db.Coaches.AsNoTracking()
            .Where(c => c.UserId == userId)
            .Select(c => new CoachReference(
                c.Id,
                c.UserId,
                c.User != null ? c.User.FullName : "Coach",
                c.Status,
                c.FacilityId))
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<RoomReference?> GetRoomAsync(Guid roomId, CancellationToken cancellationToken = default)
    {
        var room = await db.Rooms.AsNoTracking()
            .Where(r => r.Id == roomId)
            .Select(r => new
            {
                r.Id,
                r.Name,
                r.MaxCapacity,
                r.FacilityId,
                r.Status,
                r.SportId,
                SportIds = r.RoomSports.Select(rs => rs.SportId).ToList()
            })
            .FirstOrDefaultAsync(cancellationToken);

        return room is null
            ? null
            : new RoomReference(
                room.Id,
                room.Name,
                room.MaxCapacity,
                room.FacilityId,
                room.Status,
                room.SportId,
                room.SportIds);
    }

    public Task<bool> IsSportOfferedAtFacilityAsync(
        Guid facilityId,
        Guid sportId,
        CancellationToken cancellationToken = default) =>
        db.FacilitySports.AsNoTracking()
            .AnyAsync(
                fs => fs.FacilityId == facilityId && fs.SportId == sportId && fs.Status,
                cancellationToken);

    public Task<bool> HasCoachSportSpecializationAsync(
        Guid coachId,
        Guid sportId,
        CancellationToken cancellationToken = default) =>
        db.CoachSports.AsNoTracking()
            .AnyAsync(
                cs => cs.CoachId == coachId && cs.SportId == sportId,
                cancellationToken);

    public async Task<IReadOnlyDictionary<Guid, string>> GetSportNamesAsync(
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default)
    {
        if (sportIds.Count == 0)
            return new Dictionary<Guid, string>();

        return await db.Sports.AsNoTracking()
            .Where(s => sportIds.Contains(s.Id))
            .Select(s => new { s.Id, s.Name })
            .ToDictionaryAsync(s => s.Id, s => s.Name, cancellationToken);
    }

    public async Task<IReadOnlyDictionary<Guid, string>> GetFacilityNamesAsync(
        IReadOnlyCollection<Guid> facilityIds,
        CancellationToken cancellationToken = default)
    {
        if (facilityIds.Count == 0)
            return new Dictionary<Guid, string>();

        return await db.Facilities.AsNoTracking()
            .Where(f => facilityIds.Contains(f.Id))
            .Select(f => new { f.Id, f.Name })
            .ToDictionaryAsync(f => f.Id, f => f.Name, cancellationToken);
    }

    public async Task<IReadOnlyDictionary<Guid, string>> GetCoachNamesAsync(
        IReadOnlyCollection<Guid> coachIds,
        CancellationToken cancellationToken = default)
    {
        if (coachIds.Count == 0)
            return new Dictionary<Guid, string>();

        return await db.Coaches.AsNoTracking()
            .Where(c => coachIds.Contains(c.Id))
            .Select(c => new
            {
                c.Id,
                FullName = c.User != null ? c.User.FullName : "Coach"
            })
            .ToDictionaryAsync(c => c.Id, c => c.FullName, cancellationToken);
    }

    public async Task<IReadOnlyDictionary<Guid, RoomReference>> GetRoomsAsync(
        IReadOnlyCollection<Guid> roomIds,
        CancellationToken cancellationToken = default)
    {
        if (roomIds.Count == 0)
            return new Dictionary<Guid, RoomReference>();

        return await db.Rooms.AsNoTracking()
            .Where(room => room.Status && roomIds.Contains(room.Id))
            .Select(room => new RoomReference(
                room.Id,
                room.Name,
                room.MaxCapacity,
                room.FacilityId,
                room.Status,
                room.SportId,
                null))
            .ToDictionaryAsync(room => room.Id, cancellationToken);
    }

    public async Task<IReadOnlyList<EnrolledMemberSummary>> GetEnrolledMembersAsync(
        Guid classId,
        CancellationToken cancellationToken = default)
    {
        var rows = await (
            from booking in db.ClassBookings.AsNoTracking()
            join user in db.Users.AsNoTracking() on booking.UserId equals user.Id into usersGroup
            from user in usersGroup.DefaultIfEmpty()
            where booking.ClassId == classId &&
                  (booking.Status == BookingStatus.Pending ||
                   booking.Status == BookingStatus.Confirmed ||
                   booking.Status == BookingStatus.Waiting)
            orderby booking.CreatedAt
            select new
            {
                booking.UserId,
                FullName = user != null ? user.FullName : "Member",
                MemberCode = user != null ? user.MemberCode : null,
                booking.Status
            })
            .ToListAsync(cancellationToken);

        return rows.Select(x => new EnrolledMemberSummary(
            x.UserId,
            x.FullName,
            x.MemberCode,
            x.Status.ToString().ToLowerInvariant())).ToArray();
    }
}
