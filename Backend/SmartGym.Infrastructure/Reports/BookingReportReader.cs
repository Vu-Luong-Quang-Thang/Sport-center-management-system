using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Reports;
using SmartGym.Domain.Bookings;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Reports;

public sealed class BookingReportReader(SmartGymDbContext db) : IBookingReportReader
{
    public async Task<BookingReportSummary> GetAsync(
        DateTime fromUtc,
        DateTime toUtc,
        CancellationToken ct = default)
    {
        if (toUtc <= fromUtc)
            throw new ValidationException("Thời điểm kết thúc (to) phải sau thời điểm bắt đầu (from).");

        var from = new DateTimeOffset(DateTime.SpecifyKind(fromUtc, DateTimeKind.Utc));
        var to = new DateTimeOffset(DateTime.SpecifyKind(toUtc, DateTimeKind.Utc));

        var bookings = await db.ClassBookings.AsNoTracking()
            .Where(x => x.CreatedAt >= from && x.CreatedAt < to)
            .Select(x => new { x.ClassId, x.Status })
            .ToListAsync(ct);

        var total = bookings.Count;
        var pending = bookings.Count(x => x.Status == BookingStatus.Pending);
        var confirmed = bookings.Count(x => x.Status == BookingStatus.Confirmed);
        var waiting = bookings.Count(x => x.Status == BookingStatus.Waiting);
        var cancelled = bookings.Count(x => x.Status == BookingStatus.Cancelled);
        var rejected = bookings.Count(x => x.Status == BookingStatus.Rejected);
        var classCancelled = bookings.Count(x => x.Status == BookingStatus.ClassCancelled);
        var occupyingSeats = pending + confirmed;
        var cancellationRate = total == 0
            ? 0m
            : decimal.Round((cancelled + classCancelled) * 100m / total, 2);

        // Reconcile classes scheduled in [from, to) against all occupying bookings for those classes.
        var scheduledClasses = await db.Classes.AsNoTracking()
            .Where(x => x.ScheduleTime >= from && x.ScheduleTime < to)
            .OrderByDescending(x => x.ScheduleTime)
            .Select(x => new
            {
                x.Id,
                x.ClassName,
                x.ScheduleTime,
                x.RoomId,
                RoomName = x.RoomId == null
                    ? x.Room
                    : db.Rooms.Where(room => room.Id == x.RoomId).Select(room => room.Name).FirstOrDefault() ?? x.Room,
                RoomMaxCapacity = x.RoomId == null
                    ? null
                    : db.Rooms.Where(room => room.Id == x.RoomId && room.Status)
                        .Select(room => (int?)room.MaxCapacity)
                        .FirstOrDefault(),
                x.Capacity,
                x.CurrentEnrolled
            })
            .ToListAsync(ct);

        var classIds = scheduledClasses.Select(x => x.Id).ToList();
        var allClassBookings = classIds.Count == 0
            ? []
            : await db.ClassBookings.AsNoTracking()
                .Where(x => classIds.Contains(x.ClassId))
                .Select(x => new { x.ClassId, x.Status })
                .ToListAsync(ct);

        var bookingsByClass = allClassBookings
            .GroupBy(x => x.ClassId)
            .ToDictionary(g => g.Key, g => g.ToArray());

        var reconciliation = scheduledClasses.Select(c =>
        {
            bookingsByClass.TryGetValue(c.Id, out var list);
            var classOcc = list?.Count(x => x.Status is BookingStatus.Pending or BookingStatus.Confirmed) ?? 0;
            var classWait = list?.Count(x => x.Status == BookingStatus.Waiting) ?? 0;
            var classCancel = list?.Count(x => x.Status is BookingStatus.Cancelled or BookingStatus.ClassCancelled) ?? 0;
            var effectiveCapacity = c.RoomId.HasValue
                ? Math.Min(c.Capacity, c.RoomMaxCapacity ?? 0)
                : c.Capacity;
            return new ClassBookingReconciliationItem(
                c.Id,
                c.ClassName,
                c.ScheduleTime,
                c.RoomId,
                c.RoomName,
                c.Capacity,
                c.RoomMaxCapacity,
                effectiveCapacity,
                c.CurrentEnrolled,
                classOcc,
                classWait,
                classCancel,
                c.CurrentEnrolled != classOcc ||
                c.CurrentEnrolled > effectiveCapacity ||
                classOcc > effectiveCapacity);
        }).ToArray();

        return new BookingReportSummary(
            fromUtc,
            toUtc,
            total,
            pending,
            confirmed,
            waiting,
            cancelled,
            rejected,
            classCancelled,
            occupyingSeats,
            cancellationRate,
            reconciliation.Count(x => x.HasDiscrepancy),
            reconciliation);
    }
}
