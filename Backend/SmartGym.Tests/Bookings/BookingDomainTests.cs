using SmartGym.Domain.Bookings;

namespace SmartGym.Tests.Bookings;

public sealed class BookingDomainTests
{
    [Fact]
    public void GroupClass_PreventsOverbooking()
    {
        var groupClass = CreateClass(capacity: 1);
        groupClass.ReserveSeat();

        Assert.Throws<InvalidOperationException>(groupClass.ReserveSeat);
        Assert.Equal(1, groupClass.CurrentEnrolled);
    }

    [Fact]
    public void GroupClass_ReleaseSeat_MakesCapacityAvailableAgain()
    {
        var groupClass = CreateClass(capacity: 1);
        groupClass.ReserveSeat();

        groupClass.ReleaseSeat();

        Assert.Equal(0, groupClass.CurrentEnrolled);
        Assert.True(groupClass.HasAvailableSeat);
    }

    [Fact]
    public void GroupClass_ReleaseSeat_NeverMakesCountNegative()
    {
        var groupClass = CreateClass(capacity: 1);

        groupClass.ReleaseSeat();

        Assert.Equal(0, groupClass.CurrentEnrolled);
    }

    [Fact]
    public void GroupClass_UsesLowerRoomCapacityAsBookingLimit()
    {
        var groupClass = CreateClass(capacity: 15);

        Assert.Equal(10, groupClass.GetEffectiveBookingCapacity(roomMaxCapacity: 10));
        Assert.Equal(15, groupClass.GetEffectiveBookingCapacity(roomMaxCapacity: 20));
        Assert.Equal(15, groupClass.GetEffectiveBookingCapacity(roomMaxCapacity: null));
    }

    [Fact]
    public void GroupClass_ReserveSeatWithin_ReturnsVietnameseMessageWhenFull()
    {
        var groupClass = CreateClass(capacity: 15);
        for (var index = 0; index < 10; index++)
            groupClass.ReserveSeatWithin(roomMaxCapacity: 10);

        var exception = Assert.Throws<InvalidOperationException>(
            () => groupClass.ReserveSeatWithin(roomMaxCapacity: 10));

        Assert.Equal("Lớp học hoặc phòng được chỉ định không còn chỗ trống.", exception.Message);
        Assert.Equal(10, groupClass.CurrentEnrolled);
    }

    [Fact]
    public void CancelledBooking_DoesNotOccupySeat()
    {
        var booking = new ClassBooking(
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), null,
            BookingStatus.Confirmed, DateTimeOffset.UtcNow);

        booking.Cancel(DateTimeOffset.UtcNow);

        Assert.Equal(BookingStatus.Cancelled, booking.Status);
        Assert.False(booking.OccupiesSeat);
    }

    private static GroupClass CreateClass(int capacity) =>
        new(
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(),
            "Yoga", DateTimeOffset.UtcNow.AddDays(1), 60, capacity);
}
