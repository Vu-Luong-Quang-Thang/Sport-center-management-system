using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Bookings;
using SmartGym.Domain.Bookings;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Bookings;

public sealed class PersonalScheduleReader(SmartGymDbContext db) : IPersonalScheduleReader
{
    public async Task<IReadOnlyList<ScheduleEntry>> GetMemberScheduleAsync(
        Guid memberId,
        CancellationToken cancellationToken)
    {
        var rows = await (
            from booking in db.ClassBookings.AsNoTracking()
            join groupClass in db.Classes.AsNoTracking() on booking.ClassId equals groupClass.Id
            where booking.UserId == memberId &&
                  (booking.Status == BookingStatus.Pending ||
                   booking.Status == BookingStatus.Confirmed ||
                   booking.Status == BookingStatus.Waiting) &&
                  groupClass.Status
            orderby groupClass.ScheduleTime
            select new
            {
                groupClass.Id,
                groupClass.SportId,
                groupClass.CoachId,
                groupClass.FacilityId,
                groupClass.ClassName,
                groupClass.ScheduleTime,
                groupClass.DurationMinutes,
                booking.Status
            })
            .ToListAsync(cancellationToken);

        return rows.Select(x => new ScheduleEntry(
            x.Id,
            x.SportId,
            x.CoachId,
            x.FacilityId,
            x.ClassName,
            x.ScheduleTime,
            x.ScheduleTime.AddMinutes(x.DurationMinutes),
            x.Status)).ToList();
    }

    public async Task<IReadOnlyList<ScheduleEntry>> GetCoachScheduleAsync(
        Guid coachId,
        CancellationToken cancellationToken)
    {
        var rows = await db.Classes.AsNoTracking()
            .Where(x => x.CoachId == coachId &&
                        x.Status &&
                        x.ApprovalStatus.ToLower() == "approved")
            .OrderBy(x => x.ScheduleTime)
            .Select(x => new
            {
                x.Id,
                x.SportId,
                x.CoachId,
                x.FacilityId,
                x.ClassName,
                x.ScheduleTime,
                x.DurationMinutes
            })
            .ToListAsync(cancellationToken);

        return rows.Select(x => new ScheduleEntry(
            x.Id,
            x.SportId,
            x.CoachId,
            x.FacilityId,
            x.ClassName,
            x.ScheduleTime,
            x.ScheduleTime.AddMinutes(x.DurationMinutes),
            null)).ToList();
    }

    public async Task<IReadOnlyList<ScheduleEntry>> GetManagerScheduleAsync(CancellationToken cancellationToken)
    {
        var rows = await db.Classes.AsNoTracking()
            .OrderBy(x => x.ScheduleTime)
            .Select(x => new
            {
                x.Id,
                x.SportId,
                x.CoachId,
                x.FacilityId,
                x.ClassName,
                x.ScheduleTime,
                x.DurationMinutes
            })
            .ToListAsync(cancellationToken);

        return rows.Select(x => new ScheduleEntry(
            x.Id,
            x.SportId,
            x.CoachId,
            x.FacilityId,
            x.ClassName,
            x.ScheduleTime,
            x.ScheduleTime.AddMinutes(x.DurationMinutes),
            null)).ToList();
    }
}
