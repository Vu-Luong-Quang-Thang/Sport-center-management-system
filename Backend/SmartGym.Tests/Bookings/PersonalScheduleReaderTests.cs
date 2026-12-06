using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Bookings;
using SmartGym.Infrastructure.Bookings;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Bookings;

public sealed class PersonalScheduleReaderTests
{
    [Fact]
    public async Task GetMemberScheduleAsync_IncludesWaitlistedBooking()
    {
        await using var db = CreateDbContext();
        var memberId = Guid.NewGuid();
        var groupClass = CreateClass();
        db.Classes.Add(groupClass);
        db.ClassBookings.Add(new ClassBooking(
            Guid.NewGuid(),
            memberId,
            groupClass.Id,
            null,
            BookingStatus.Waiting,
            DateTimeOffset.UtcNow));
        await db.SaveChangesAsync();

        var schedule = await new PersonalScheduleReader(db)
            .GetMemberScheduleAsync(memberId, CancellationToken.None);

        var entry = Assert.Single(schedule);
        Assert.Equal(BookingStatus.Waiting, entry.BookingStatus);
    }

    [Fact]
    public async Task GetCoachScheduleAsync_ExcludesPendingClass()
    {
        await using var db = CreateDbContext();
        var coachId = Guid.NewGuid();
        var approvedClass = CreateClass(coachId);
        var pendingClass = CreateClass(coachId);
        db.Classes.AddRange(approvedClass, pendingClass);
        db.Entry(pendingClass).Property(x => x.ApprovalStatus).CurrentValue = "pending";
        await db.SaveChangesAsync();

        var schedule = await new PersonalScheduleReader(db)
            .GetCoachScheduleAsync(coachId, CancellationToken.None);

        var entry = Assert.Single(schedule);
        Assert.Equal(approvedClass.Id, entry.ClassId);
    }

    private static SmartGymDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new SmartGymDbContext(options);
    }

    private static GroupClass CreateClass(Guid? coachId = null) =>
        new(
            Guid.NewGuid(),
            Guid.NewGuid(),
            coachId ?? Guid.NewGuid(),
            Guid.NewGuid(),
            "Yoga",
            DateTimeOffset.UtcNow.AddDays(1),
            60,
            10);
}
