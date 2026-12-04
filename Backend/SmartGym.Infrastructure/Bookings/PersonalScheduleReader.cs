using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Bookings;
using SmartGym.Domain.Bookings;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Bookings;

public sealed class PersonalScheduleReader(SmartGymDbContext db) : IPersonalScheduleReader
{
    public async Task<IReadOnlyList<ScheduleEntry>> GetMemberScheduleAsync(
        Guid memberId,
        CancellationToken cancellationToken) =>
        await (
            from booking in db.ClassBookings.AsNoTracking()
            join groupClass in db.Classes.AsNoTracking() on booking.ClassId equals groupClass.Id
            where booking.UserId == memberId &&
                  (booking.Status == BookingStatus.Pending || booking.Status == BookingStatus.Confirmed) &&
                  groupClass.Status
            orderby groupClass.ScheduleTime
            select new ScheduleEntry(
                groupClass.Id,
                groupClass.SportId,
                groupClass.CoachId,
                groupClass.FacilityId,
                groupClass.ClassName,
                groupClass.ScheduleTime,
                groupClass.ScheduleTime.AddMinutes(groupClass.DurationMinutes),
                booking.Status,
                groupClass.ParentId,
                groupClass.SessionNumber,
                groupClass.TotalSessions))
        .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<ScheduleEntry>> GetCoachScheduleAsync(
        Guid coachId,
        CancellationToken cancellationToken) =>
        await db.Classes.AsNoTracking()
            .Where(x => x.CoachId == coachId && x.Status)
            .OrderBy(x => x.ScheduleTime)
            .Select(x => new ScheduleEntry(
                x.Id,
                x.SportId,
                x.CoachId,
                x.FacilityId,
                x.ClassName,
                x.ScheduleTime,
                x.ScheduleTime.AddMinutes(x.DurationMinutes),
                null,
                x.ParentId,
                x.SessionNumber,
                x.TotalSessions))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<ScheduleEntry>> GetManagerScheduleAsync(CancellationToken cancellationToken) =>
        await db.Classes.AsNoTracking()
            .OrderBy(x => x.ScheduleTime)
            .Select(x => new ScheduleEntry(
                x.Id,
                x.SportId,
                x.CoachId,
                x.FacilityId,
                x.ClassName,
                x.ScheduleTime,
                x.ScheduleTime.AddMinutes(x.DurationMinutes),
                null,
                x.ParentId,
                x.SessionNumber,
                x.TotalSessions))
            .ToListAsync(cancellationToken);
}
