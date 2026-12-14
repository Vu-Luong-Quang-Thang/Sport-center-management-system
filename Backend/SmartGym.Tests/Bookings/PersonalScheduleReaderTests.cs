using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Bookings;
using SmartGym.Domain.Entities;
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
    public async Task GetMemberScheduleAsync_IncludesRoomAndSeriesContract()
    {
        await using var db = CreateDbContext();
        var memberId = Guid.NewGuid();
        var room = new Room
        {
            Id = Guid.NewGuid(),
            FacilityId = Guid.NewGuid(),
            Name = "Studio Yoga",
            MaxCapacity = 18
        };
        var seriesId = Guid.NewGuid();
        var groupClass = GroupClass.CreateScheduled(
            Guid.NewGuid(),
            Guid.NewGuid(),
            room.FacilityId,
            "Yoga",
            DateTimeOffset.UtcNow.AddDays(1),
            60,
            10,
            "approved",
            roomId: room.Id,
            seriesId: seriesId,
            sessionNumber: 2,
            classType: "group");

        db.Rooms.Add(room);
        db.Classes.Add(groupClass);
        db.ClassBookings.Add(new ClassBooking(
            Guid.NewGuid(),
            memberId,
            groupClass.Id,
            null,
            BookingStatus.Confirmed,
            DateTimeOffset.UtcNow));
        await db.SaveChangesAsync();

        var entry = Assert.Single(await new PersonalScheduleReader(db)
            .GetMemberScheduleAsync(memberId, CancellationToken.None));

        Assert.Equal(room.Id, entry.RoomId);
        Assert.Equal("Studio Yoga", entry.RoomName);
        Assert.Equal(18, entry.RoomMaxCapacity);
        Assert.Equal(seriesId, entry.SeriesId);
        Assert.Equal(2, entry.SessionNumber);
        Assert.Equal("group", entry.ClassType);
    }

    [Fact]
    public async Task GetMemberScheduleAsync_ReflectsRescheduledTimeAndRoom()
    {
        await using var db = CreateDbContext();
        var memberId = Guid.NewGuid();
        var groupClass = CreateClass();
        var newRoom = new Room
        {
            Id = Guid.NewGuid(),
            FacilityId = groupClass.FacilityId!.Value,
            Name = "Studio B",
            MaxCapacity = 12
        };
        var newStart = DateTimeOffset.UtcNow.AddDays(2);
        groupClass.UpdateAndReschedule(
            groupClass.SportId!.Value,
            groupClass.CoachId,
            groupClass.FacilityId.Value,
            groupClass.ClassName,
            newStart,
            90,
            10,
            level: null,
            room: newRoom.Name,
            roomId: newRoom.Id);

        db.Rooms.Add(newRoom);
        db.Classes.Add(groupClass);
        db.ClassBookings.Add(new ClassBooking(
            Guid.NewGuid(), memberId, groupClass.Id, null,
            BookingStatus.Confirmed, DateTimeOffset.UtcNow));
        await db.SaveChangesAsync();

        var entry = Assert.Single(await new PersonalScheduleReader(db)
            .GetMemberScheduleAsync(memberId, CancellationToken.None));

        Assert.Equal(newStart.ToUniversalTime(), entry.StartsAt);
        Assert.Equal(newStart.ToUniversalTime().AddMinutes(90), entry.EndsAt);
        Assert.Equal(newRoom.Id, entry.RoomId);
        Assert.Equal("Studio B", entry.RoomName);
    }

    [Fact]
    public async Task GetMemberScheduleAsync_KeepsCancelledClassVisibleWithCancelledStatus()
    {
        await using var db = CreateDbContext();
        var memberId = Guid.NewGuid();
        var groupClass = CreateClass();
        var booking = new ClassBooking(
            Guid.NewGuid(), memberId, groupClass.Id, null,
            BookingStatus.Confirmed, DateTimeOffset.UtcNow);
        groupClass.CancelClass();
        booking.MarkClassCancelled(DateTimeOffset.UtcNow);

        db.Classes.Add(groupClass);
        db.ClassBookings.Add(booking);
        await db.SaveChangesAsync();

        var entry = Assert.Single(await new PersonalScheduleReader(db)
            .GetMemberScheduleAsync(memberId, CancellationToken.None));

        Assert.Equal(BookingStatus.ClassCancelled, entry.BookingStatus);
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

    [Fact]
    public async Task CoachAndManagerSchedules_ExcludeCancelledClass()
    {
        await using var db = CreateDbContext();
        var coachId = Guid.NewGuid();
        var cancelledClass = CreateClass(coachId);
        cancelledClass.CancelClass();
        db.Classes.Add(cancelledClass);
        await db.SaveChangesAsync();

        var reader = new PersonalScheduleReader(db);
        var coachSchedule = await reader.GetCoachScheduleAsync(coachId, CancellationToken.None);
        var managerSchedule = await reader.GetManagerScheduleAsync(CancellationToken.None);

        Assert.Empty(coachSchedule);
        Assert.Empty(managerSchedule);
    }

    [Fact]
    public async Task PersonalSchedules_IgnoreInactiveRoomCapacity()
    {
        await using var db = CreateDbContext();
        var memberId = Guid.NewGuid();
        var coachId = Guid.NewGuid();
        var room = new Room
        {
            Id = Guid.NewGuid(),
            FacilityId = Guid.NewGuid(),
            Name = "Phòng đã khóa",
            MaxCapacity = 18,
            Status = false
        };
        var groupClass = GroupClass.CreateScheduled(
            Guid.NewGuid(), coachId, room.FacilityId, "Yoga",
            DateTimeOffset.UtcNow.AddDays(1), 60, 10, "approved",
            room: "Phòng cũ", roomId: room.Id);
        db.Rooms.Add(room);
        db.Classes.Add(groupClass);
        db.ClassBookings.Add(new ClassBooking(
            Guid.NewGuid(), memberId, groupClass.Id, null,
            BookingStatus.Confirmed, DateTimeOffset.UtcNow));
        await db.SaveChangesAsync();

        var reader = new PersonalScheduleReader(db);
        var memberEntry = Assert.Single(await reader.GetMemberScheduleAsync(memberId, CancellationToken.None));
        var coachEntry = Assert.Single(await reader.GetCoachScheduleAsync(coachId, CancellationToken.None));
        var managerEntry = Assert.Single(await reader.GetManagerScheduleAsync(CancellationToken.None));

        Assert.Null(memberEntry.RoomMaxCapacity);
        Assert.Null(coachEntry.RoomMaxCapacity);
        Assert.Null(managerEntry.RoomMaxCapacity);
        Assert.Equal("Phòng cũ", memberEntry.RoomName);
        Assert.Equal("Phòng cũ", coachEntry.RoomName);
        Assert.Equal("Phòng cũ", managerEntry.RoomName);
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
