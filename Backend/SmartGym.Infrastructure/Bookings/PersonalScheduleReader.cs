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
                  (((booking.Status == BookingStatus.Pending ||
                     booking.Status == BookingStatus.Confirmed ||
                     booking.Status == BookingStatus.Waiting) &&
                    groupClass.Status) ||
                   booking.Status == BookingStatus.ClassCancelled)
            orderby groupClass.ScheduleTime
            select new
            {
                groupClass.Id,
                groupClass.SportId,
                groupClass.CoachId,
                groupClass.FacilityId,
                groupClass.RoomId,
                groupClass.SeriesId,
                groupClass.SessionNumber,
                groupClass.ClassType,
                groupClass.ClassName,
                RoomName = groupClass.RoomId == null
                    ? groupClass.Room
                    : db.Rooms.Where(room => room.Id == groupClass.RoomId && room.Status).Select(room => room.Name).FirstOrDefault() ?? groupClass.Room,
                RoomMaxCapacity = groupClass.RoomId == null
                    ? null
                    : db.Rooms.Where(room => room.Id == groupClass.RoomId && room.Status).Select(room => (int?)room.MaxCapacity).FirstOrDefault(),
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
            x.RoomId,
            x.SeriesId,
            x.SessionNumber,
            x.ClassType,
            x.ClassName,
            x.RoomName,
            x.RoomMaxCapacity,
            x.ScheduleTime,
            x.ScheduleTime.AddMinutes(x.DurationMinutes),
            x.Status == BookingStatus.ClassCancelled,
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
                x.RoomId,
                x.SeriesId,
                x.SessionNumber,
                x.ClassType,
                x.ClassName,
                RoomName = x.RoomId == null
                    ? x.Room
                    : db.Rooms.Where(room => room.Id == x.RoomId && room.Status).Select(room => room.Name).FirstOrDefault() ?? x.Room,
                RoomMaxCapacity = x.RoomId == null
                    ? null
                    : db.Rooms.Where(room => room.Id == x.RoomId && room.Status).Select(room => (int?)room.MaxCapacity).FirstOrDefault(),
                x.ScheduleTime,
                x.DurationMinutes,
                x.Status
            })
            .ToListAsync(cancellationToken);

        return rows.Select(x => new ScheduleEntry(
            x.Id,
            x.SportId,
            x.CoachId,
            x.FacilityId,
            x.RoomId,
            x.SeriesId,
            x.SessionNumber,
            x.ClassType,
            x.ClassName,
            x.RoomName,
            x.RoomMaxCapacity,
            x.ScheduleTime,
            x.ScheduleTime.AddMinutes(x.DurationMinutes),
            !x.Status,
            null)).ToList();
    }

    public async Task<IReadOnlyList<ScheduleEntry>> GetManagerScheduleAsync(CancellationToken cancellationToken)
    {
        var rows = await db.Classes.AsNoTracking()
            .Where(x => x.Status)
            .OrderBy(x => x.ScheduleTime)
            .Select(x => new
            {
                x.Id,
                x.SportId,
                x.CoachId,
                x.FacilityId,
                x.RoomId,
                x.SeriesId,
                x.SessionNumber,
                x.ClassType,
                x.ClassName,
                RoomName = x.RoomId == null
                    ? x.Room
                    : db.Rooms.Where(room => room.Id == x.RoomId && room.Status).Select(room => room.Name).FirstOrDefault() ?? x.Room,
                RoomMaxCapacity = x.RoomId == null
                    ? null
                    : db.Rooms.Where(room => room.Id == x.RoomId && room.Status).Select(room => (int?)room.MaxCapacity).FirstOrDefault(),
                x.ScheduleTime,
                x.DurationMinutes,
                x.Status
            })
            .ToListAsync(cancellationToken);

        return rows.Select(x => new ScheduleEntry(
            x.Id,
            x.SportId,
            x.CoachId,
            x.FacilityId,
            x.RoomId,
            x.SeriesId,
            x.SessionNumber,
            x.ClassType,
            x.ClassName,
            x.RoomName,
            x.RoomMaxCapacity,
            x.ScheduleTime,
            x.ScheduleTime.AddMinutes(x.DurationMinutes),
            !x.Status,
            null)).ToList();
    }
}
