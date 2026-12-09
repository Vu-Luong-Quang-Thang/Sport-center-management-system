using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Bookings;
using SmartGym.Infrastructure.Persistence;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Tests.Reports;

public sealed class BookingReportReaderTests
{
    [Fact]
    public async Task Counts_all_six_booking_statuses_and_detects_enrollment_discrepancy()
    {
        using var db = new SmartGymDbContext(
            new DbContextOptionsBuilder<SmartGymDbContext>()
                .UseInMemoryDatabase($"booking-report-{Guid.NewGuid()}")
                .Options);

        var scheduleAt = new DateTimeOffset(2026, 12, 15, 8, 0, 0, TimeSpan.Zero);
        var groupClass = GroupClass.CreateScheduled(
            Guid.NewGuid(), null, Guid.NewGuid(), "HIIT Core", scheduleAt, 60, 10, "approved");
        groupClass.ReserveSeat();

        var created = new DateTimeOffset(2026, 12, 10, 9, 0, 0, TimeSpan.Zero);
        db.Classes.Add(groupClass);
        db.ClassBookings.AddRange(
            new ClassBooking(Guid.NewGuid(), Guid.NewGuid(), groupClass.Id, null, BookingStatus.Pending, created),
            new ClassBooking(Guid.NewGuid(), Guid.NewGuid(), groupClass.Id, null, BookingStatus.Confirmed, created),
            new ClassBooking(Guid.NewGuid(), Guid.NewGuid(), groupClass.Id, null, BookingStatus.Waiting, created),
            new ClassBooking(Guid.NewGuid(), Guid.NewGuid(), groupClass.Id, null, BookingStatus.Cancelled, created),
            new ClassBooking(Guid.NewGuid(), Guid.NewGuid(), groupClass.Id, null, BookingStatus.Rejected, created),
            new ClassBooking(Guid.NewGuid(), Guid.NewGuid(), groupClass.Id, null, BookingStatus.ClassCancelled, created));
        await db.SaveChangesAsync();

        var reader = new BookingReportReader(db);
        var summary = await reader.GetAsync(
            new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2026, 12, 31, 0, 0, 0, DateTimeKind.Utc));

        Assert.Equal(6, summary.Total);
        Assert.Equal(1, summary.Pending);
        Assert.Equal(1, summary.Confirmed);
        Assert.Equal(1, summary.Waiting);
        Assert.Equal(1, summary.Cancelled);
        Assert.Equal(1, summary.Rejected);
        Assert.Equal(1, summary.ClassCancelled);
        Assert.Equal(2, summary.OccupyingSeats);
        Assert.Equal(1, summary.DiscrepancyClassesCount);
        Assert.Single(summary.Reconciliation);
        Assert.True(summary.Reconciliation[0].HasDiscrepancy);
    }
}
