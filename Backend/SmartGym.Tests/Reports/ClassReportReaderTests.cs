using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Reports;
using SmartGym.Domain.Bookings;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Tests.Reports;

public sealed class ClassReportReaderTests
{
    [Fact]
    public async Task Separates_rejected_from_cancelled_and_excludes_pending_from_occupancy()
    {
        using var db = CreateInMemoryDb();

        var sport = new Sport { Id = Guid.NewGuid(), Name = "Yoga" };
        var facility = new Facility { Id = Guid.NewGuid(), Name = "Central" };

        var approved = GroupClass.CreateScheduled(
            sport.Id,
            null,
            facility.Id,
            "Morning Yoga",
            new DateTimeOffset(2099, 12, 10, 8, 0, 0, TimeSpan.Zero),
            60,
            10,
            "approved",
            room: "Studio A");
        approved.ReserveSeat();
        approved.ReserveSeat();

        var pending = GroupClass.CreateScheduled(
            sport.Id,
            null,
            facility.Id,
            "Pending Yoga",
            new DateTimeOffset(2099, 12, 11, 8, 0, 0, TimeSpan.Zero),
            60,
            20,
            "pending",
            room: "Studio A");

        var rejected = GroupClass.CreateScheduled(
            sport.Id,
            null,
            facility.Id,
            "Rejected Yoga",
            new DateTimeOffset(2099, 12, 12, 8, 0, 0, TimeSpan.Zero),
            60,
            15,
            "pending",
            room: "Studio B");
        rejected.Reject();

        var cancelled = GroupClass.CreateScheduled(
            sport.Id,
            null,
            facility.Id,
            "Cancelled Yoga",
            new DateTimeOffset(2099, 12, 13, 8, 0, 0, TimeSpan.Zero),
            60,
            12,
            "approved",
            room: "Studio A");
        cancelled.CancelClass();

        db.Sports.Add(sport);
        db.Facilities.Add(facility);
        db.Classes.AddRange(approved, pending, rejected, cancelled);
        await db.SaveChangesAsync();

        var reader = new ClassReportReader(db);
        var summary = await reader.GetAsync(
            new DateTime(2099, 12, 1, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2099, 12, 31, 0, 0, 0, DateTimeKind.Utc));

        Assert.Equal(4, summary.TotalClasses);
        Assert.Equal(1, summary.ActiveClasses);
        Assert.Equal(1, summary.PendingClasses);
        Assert.Equal(1, summary.RejectedClasses);
        Assert.Equal(1, summary.CancelledClasses);
        Assert.Equal(10, summary.Capacity);
        Assert.Equal(2, summary.CurrentEnrolled);
        Assert.Equal(20m, summary.OccupancyPercent);
        Assert.Equal(20m, summary.AverageClassFillRatePercent);
        Assert.Equal(25m, summary.CancellationRatePercent);
        Assert.Equal(25m, summary.ProposalRejectionRatePercent);
        Assert.Single(summary.BySport);
        Assert.Single(summary.ByFacility);
        Assert.Equal(2, summary.ByFacilityRoom.Count);
        Assert.Single(summary.PeakHours);
        Assert.Equal(15, summary.PeakHours[0].Hour); // 08:00 UTC == 15:00 UTC+7
        Assert.Equal("15:00 - 16:00", summary.PeakHours[0].TimeSlotLabel);
        Assert.True(summary.PeakHours[0].IsPeak);
        Assert.Equal(4, summary.ClassFillRates.Count);
    }

    [Fact]
    public async Task EmptyRange_ReturnsZeroCountsAndSafeZeroPercentages()
    {
        using var db = CreateInMemoryDb();
        var reader = new ClassReportReader(db);

        var summary = await reader.GetAsync(
            new DateTime(2099, 12, 1, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2099, 12, 31, 0, 0, 0, DateTimeKind.Utc));

        Assert.Equal(0, summary.TotalClasses);
        Assert.Equal(0, summary.ActiveClasses);
        Assert.Equal(0, summary.PendingClasses);
        Assert.Equal(0, summary.RejectedClasses);
        Assert.Equal(0, summary.CancelledClasses);
        Assert.Equal(0, summary.Capacity);
        Assert.Equal(0, summary.CurrentEnrolled);
        Assert.Equal(0m, summary.OccupancyPercent);
        Assert.Equal(0m, summary.AverageClassFillRatePercent);
        Assert.Equal(0m, summary.CancellationRatePercent);
        Assert.Equal(0m, summary.ProposalRejectionRatePercent);
        Assert.Equal(0, summary.FullClassesCount);
        Assert.Equal(0, summary.EmptyClassesCount);
        Assert.Null(summary.PeakHour);
        Assert.Empty(summary.BySport);
        Assert.Empty(summary.ByFacility);
        Assert.Empty(summary.ByFacilityRoom);
        Assert.Empty(summary.PeakHours);
        Assert.Empty(summary.ClassFillRates);
        Assert.Equal(4, summary.StatusBreakdown.Count);
        Assert.All(summary.StatusBreakdown, item => Assert.Equal(0m, item.SharePercent));
    }

    [Fact]
    public void ZeroCapacityRecords_HandleUtilizationMathSafely()
    {
        var sportId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();
        var fromUtc = new DateTime(2099, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var toUtc = new DateTime(2099, 12, 10, 0, 0, 0, DateTimeKind.Utc);

        IReadOnlyList<ClassReportRecord> records =
        [
            new(
                Guid.NewGuid(),
                "Zero Capacity Workshop",
                sportId,
                "Pilates",
                facilityId,
                "West",
                "Room 1",
                null,
                null,
                new DateTimeOffset(2099, 12, 5, 11, 0, 0, TimeSpan.Zero),
                60,
                Capacity: 0,
                CurrentEnrolled: 0,
                Status: true,
                ApprovalStatus: "approved"),
            new(
                Guid.NewGuid(),
                "Corrupt Negative Capacity",
                sportId,
                "Pilates",
                facilityId,
                "West",
                null,
                null,
                null,
                new DateTimeOffset(2099, 12, 5, 11, 0, 0, TimeSpan.Zero),
                60,
                Capacity: -5,
                CurrentEnrolled: 3,
                Status: true,
                ApprovalStatus: "approved")
        ];

        var summary = ClassReportAggregator.BuildSummary(
            fromUtc,
            toUtc,
            new DateOnly(2099, 12, 1),
            new DateOnly(2099, 12, 10),
            DateTimeOffset.UtcNow,
            new ClassReportFilters(null, null, null, null),
            records);

        Assert.Equal(0, summary.Capacity);
        Assert.Equal(3, summary.CurrentEnrolled);
        Assert.Equal(0m, summary.OccupancyPercent);
        Assert.Equal(0m, summary.AverageClassFillRatePercent);
        Assert.Equal(0, summary.FullClassesCount);
        Assert.Equal(1, summary.EmptyClassesCount);
        Assert.Single(summary.BySport);
        Assert.Equal(0m, summary.BySport[0].OccupancyPercent);
        Assert.Equal(2, summary.ByFacilityRoom.Count);
        Assert.All(summary.ByFacilityRoom, r => Assert.Equal(0m, r.OccupancyPercent));
        Assert.NotNull(summary.PeakHour);
        Assert.Equal(18, summary.PeakHour!.Hour); // 11:00 UTC == 18:00 UTC+7
        Assert.Equal(0m, summary.PeakHour.OccupancyPercent);
    }

    [Fact]
    public async Task Reader_ResolvesCoachNames_FacilityRooms_And_PeakHourOccupancy()
    {
        using var db = CreateInMemoryDb();

        var role = new Role { Id = Guid.NewGuid(), Name = "coach" };
        var coachUser = new User { Id = Guid.NewGuid(), RoleId = role.Id, FullName = "Nguyen Minh Coach", Status = true };
        var coach = new Coach { Id = Guid.NewGuid(), UserId = coachUser.Id, Status = true };
        var yoga = new Sport { Id = Guid.NewGuid(), Name = "Yoga" };
        var boxing = new Sport { Id = Guid.NewGuid(), Name = "Boxing" };
        var central = new Facility { Id = Guid.NewGuid(), Name = "Central" };

        // 01:00 UTC == 08:00 UTC+7 (5/10 = 50%)
        var morningClass = GroupClass.CreateScheduled(
            yoga.Id, coach.Id, central.Id, "Morning Flow",
            new DateTimeOffset(2099, 12, 10, 1, 0, 0, TimeSpan.Zero), 60, 10, "approved", room: "Studio A");
        for (var i = 0; i < 5; i++) morningClass.ReserveSeat();

        // 11:00 UTC == 18:00 UTC+7 (10/10 = 100% -> peak hour!)
        var eveningClass1 = GroupClass.CreateScheduled(
            boxing.Id, coach.Id, central.Id, "Evening Boxing",
            new DateTimeOffset(2099, 12, 10, 11, 0, 0, TimeSpan.Zero), 60, 10, "approved", room: "studio a");
        for (var i = 0; i < 10; i++) eveningClass1.ReserveSeat();

        // 11:00 UTC == 18:00 UTC+7 (4/10 = 40%, combined 18:00 slot = 14/20 = 70% > 50%)
        var eveningClass2 = GroupClass.CreateScheduled(
            yoga.Id, null, central.Id, "Evening Stretch",
            new DateTimeOffset(2099, 12, 10, 11, 0, 0, TimeSpan.Zero), 60, 10, "approved", room: null);
        for (var i = 0; i < 4; i++) eveningClass2.ReserveSeat();

        db.Roles.Add(role);
        db.Users.Add(coachUser);
        db.Coaches.Add(coach);
        db.Sports.AddRange(yoga, boxing);
        db.Facilities.Add(central);
        db.Classes.AddRange(morningClass, eveningClass1, eveningClass2);
        await db.SaveChangesAsync();

        var reader = new ClassReportReader(db);
        var summary = await reader.GetAsync(
            new DateTime(2099, 12, 1, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2099, 12, 31, 0, 0, 0, DateTimeKind.Utc));

        Assert.Equal(3, summary.ActiveClasses);
        Assert.Equal(30, summary.Capacity);
        Assert.Equal(19, summary.CurrentEnrolled);
        Assert.Equal(63.33m, summary.OccupancyPercent);
        Assert.Equal(63.33m, summary.AverageClassFillRatePercent);
        Assert.Equal(1, summary.FullClassesCount);
        Assert.Equal(0, summary.EmptyClassesCount);

        // Studio A grouped case-insensitively (Morning Flow 5/10 + Evening Boxing 10/10 = 15/20 = 75%)
        // plus unassigned room ("Chưa gán phòng" 4/10 = 40%)
        Assert.Equal(2, summary.ByFacilityRoom.Count);
        var studioA = summary.ByFacilityRoom[0];
        Assert.Equal(75m, studioA.OccupancyPercent);
        Assert.Equal(2, studioA.ActiveClasses);
        Assert.Equal("Chưa gán phòng", summary.ByFacilityRoom[1].Room);
        Assert.Equal(40m, summary.ByFacilityRoom[1].OccupancyPercent);

        // Peak hour at 18:00 - 19:00 UTC+7 (70%)
        Assert.NotNull(summary.PeakHour);
        Assert.Equal(18, summary.PeakHour!.Hour);
        Assert.Equal("18:00 - 19:00", summary.PeakHour.TimeSlotLabel);
        Assert.Equal(70m, summary.PeakHour.OccupancyPercent);
        Assert.Equal(2, summary.PeakHours.Count);
        Assert.False(summary.PeakHours[0].IsPeak);
        Assert.True(summary.PeakHours[1].IsPeak);

        // Coach name resolved on classes with CoachId
        var boxingItem = summary.ClassFillRates.Single(x => x.ClassId == eveningClass1.Id);
        Assert.Equal("Nguyen Minh Coach", boxingItem.CoachName);
        Assert.Equal(100m, boxingItem.FillRatePercent);
        Assert.Equal(0, boxingItem.AvailableSpots);
    }

    [Fact]
    public async Task Reader_ThrowsValidationException_WhenToIsNotAfterFrom()
    {
        using var db = CreateInMemoryDb();
        var reader = new ClassReportReader(db);
        var dt = new DateTime(2099, 12, 10, 0, 0, 0, DateTimeKind.Utc);

        await Assert.ThrowsAsync<ValidationException>(() => reader.GetAsync(dt, dt));
        await Assert.ThrowsAsync<ValidationException>(() => reader.GetAsync(dt.AddDays(1), dt));
    }

    [Fact]
    public void ProposalRejectionRate_UsesTotalClassesAsDenominator()
    {
        var sportId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();
        var fromUtc = new DateTime(2099, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var toUtc = new DateTime(2099, 12, 31, 0, 0, 0, DateTimeKind.Utc);

        var records = Enumerable.Range(1, 9)
            .Select(i => new ClassReportRecord(
                Guid.NewGuid(),
                $"Approved Class {i}",
                sportId,
                "Yoga",
                facilityId,
                "Central",
                "Studio A",
                null,
                null,
                new DateTimeOffset(2099, 12, i, 2, 0, 0, TimeSpan.Zero),
                60,
                15,
                10,
                Status: true,
                ApprovalStatus: "approved"))
            .Append(new ClassReportRecord(
                Guid.NewGuid(),
                "Rejected Proposal",
                sportId,
                "Yoga",
                facilityId,
                "Central",
                "Studio A",
                null,
                null,
                new DateTimeOffset(2099, 12, 10, 2, 0, 0, TimeSpan.Zero),
                60,
                15,
                0,
                Status: false,
                ApprovalStatus: "rejected"))
            .ToArray();

        var summary = ClassReportAggregator.BuildSummary(
            fromUtc,
            toUtc,
            new DateOnly(2099, 12, 1),
            new DateOnly(2099, 12, 30),
            DateTimeOffset.UtcNow,
            new ClassReportFilters(null, null, null, null),
            records);

        Assert.Equal(10, summary.TotalClasses);
        Assert.Equal(9, summary.ActiveClasses);
        Assert.Equal(0, summary.PendingClasses);
        Assert.Equal(1, summary.RejectedClasses);
        Assert.Equal(10m, summary.ProposalRejectionRatePercent);
    }

    [Fact]
    public void PeakHour_At23Local_FormatsTimeSlotLabelAs2300To0000()
    {
        var sportId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();
        var fromUtc = new DateTime(2099, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var toUtc = new DateTime(2099, 12, 31, 0, 0, 0, DateTimeKind.Utc);

        // 16:00 UTC == 23:00 UTC+7
        IReadOnlyList<ClassReportRecord> records =
        [
            new(
                Guid.NewGuid(),
                "Late Night Conditioning",
                sportId,
                "Boxing",
                facilityId,
                "Central",
                "Studio B",
                null,
                null,
                new DateTimeOffset(2099, 12, 10, 16, 0, 0, TimeSpan.Zero),
                60,
                10,
                8,
                Status: true,
                ApprovalStatus: "approved")
        ];

        var summary = ClassReportAggregator.BuildSummary(
            fromUtc,
            toUtc,
            new DateOnly(2099, 12, 1),
            new DateOnly(2099, 12, 30),
            DateTimeOffset.UtcNow,
            new ClassReportFilters(null, null, null, null),
            records);

        Assert.NotNull(summary.PeakHour);
        Assert.Equal(23, summary.PeakHour!.Hour);
        Assert.Equal("23:00 - 00:00", summary.PeakHour.TimeSlotLabel);
        Assert.Single(summary.PeakHours);
        Assert.Equal("23:00 - 00:00", summary.PeakHours[0].TimeSlotLabel);
    }

    private static SmartGymDbContext CreateInMemoryDb() =>
        new(new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"class-report-{Guid.NewGuid()}")
            .Options);
}
