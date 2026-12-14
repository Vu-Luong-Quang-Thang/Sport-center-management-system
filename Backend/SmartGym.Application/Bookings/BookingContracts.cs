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
    Guid? SportId,
    Guid? CoachId,
    Guid? FacilityId,
    Guid? RoomId,
    Guid? SeriesId,
    int? SessionNumber,
    string ClassType,
    string ClassName,
    string? RoomName,
    int? RoomMaxCapacity,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    bool IsCancelled,
    BookingStatus? BookingStatus);

public sealed record ClassSportLookup(Guid? SportId);
