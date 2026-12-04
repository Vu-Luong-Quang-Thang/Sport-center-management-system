using SmartGym.Domain.Bookings;

namespace SmartGym.Application.Bookings;

public sealed record BookClassRequest(Guid? SubscriptionId);
public sealed record BookClassForMemberRequest(Guid MemberId, Guid? SubscriptionId);
public sealed record CancelClassForMemberRequest(Guid MemberId);

public enum BookingOutcome
{
    Confirmed,
    Waitlisted,
    AlreadyBooked,
    AlreadyWaitlisted,
    ClassNotFound,
    ClassUnavailable,
    BookingNotFound,
    Cancelled
}

public sealed record BookingResult(
    BookingOutcome Outcome,
    Guid ClassId,
    Guid? BookingId = null,
    Guid? PromotedMemberId = null);

public sealed record ScheduleEntry(
    Guid ClassId,
    Guid SportId,
    Guid? CoachId,
    Guid FacilityId,
    string ClassName,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    BookingStatus? BookingStatus,
    Guid? ParentId,
    int SessionNumber,
    int TotalSessions);
