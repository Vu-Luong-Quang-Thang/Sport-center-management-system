using SmartGym.Domain.Enrollment;

namespace SmartGym.Application.Enrollment;

public sealed record EnrollCourseRequest(string IdempotencyKey);
public sealed record AssistedEnrollCourseRequest(Guid MemberId, string IdempotencyKey);
public sealed record AssistedCancelEnrollmentRequest(Guid MemberId);

public enum EnrollmentOutcome
{
    Held,
    Waitlisted,
    AlreadyEnrolled,
    AlreadyWaitlisted,
    CourseNotFound,
    CourseClosed,
    EnrollmentNotFound,
    Cancelled
}

public sealed record EnrollmentResult(
    EnrollmentOutcome Outcome,
    Guid CourseId,
    Guid? EnrollmentId = null,
    Guid? WaitlistEntryId = null,
    DateTimeOffset? HeldUntil = null,
    Guid? PromotedMemberId = null);

public sealed record ScheduleEntry(
    Guid CourseId,
    Guid SessionId,
    Guid SportId,
    Guid CoachId,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    EnrollmentStatus? EnrollmentStatus);
