namespace SmartGym.Domain.Bookings;

public sealed class ClassBooking
{
    private ClassBooking() { }

    public ClassBooking(
        Guid id,
        Guid userId,
        Guid classId,
        Guid? subscriptionId,
        BookingStatus status,
        DateTimeOffset createdAt)
    {
        Id = id;
        UserId = userId;
        ClassId = classId;
        SubscriptionId = subscriptionId;
        Status = status;
        CreatedAt = createdAt;
    }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid ClassId { get; private set; }
    public Guid? SubscriptionId { get; private set; }
    public BookingStatus Status { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? CancelledAt { get; private set; }

    public bool OccupiesSeat => Status is BookingStatus.Pending or BookingStatus.Confirmed;

    public void Confirm() => Status = BookingStatus.Confirmed;

    public void Cancel(DateTimeOffset now)
    {
        if (Status is BookingStatus.Cancelled or BookingStatus.ClassCancelled)
            return;
        Status = BookingStatus.Cancelled;
        CancelledAt = now;
    }

    public void MarkClassCancelled(DateTimeOffset now)
    {
        if (Status is BookingStatus.Cancelled or BookingStatus.Rejected or BookingStatus.ClassCancelled)
            return;
        Status = BookingStatus.ClassCancelled;
        CancelledAt = now;
    }
}
