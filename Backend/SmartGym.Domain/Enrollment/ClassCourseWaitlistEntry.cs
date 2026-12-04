namespace SmartGym.Domain.Enrollment;

public sealed class ClassCourseWaitlistEntry
{
    private ClassCourseWaitlistEntry() { }

    public ClassCourseWaitlistEntry(Guid id, Guid courseId, Guid memberId, DateTimeOffset joinedAt)
    {
        Id = id;
        CourseId = courseId;
        MemberId = memberId;
        JoinedAt = joinedAt;
    }

    public Guid Id { get; private set; }
    public Guid CourseId { get; private set; }
    public Guid MemberId { get; private set; }
    public DateTimeOffset JoinedAt { get; private set; }
    public WaitlistStatus Status { get; private set; } = WaitlistStatus.Waiting;
    public DateTimeOffset? PromotedAt { get; private set; }

    public void Promote(DateTimeOffset now)
    {
        if (Status != WaitlistStatus.Waiting)
            throw new InvalidOperationException("Only waiting entries can be promoted.");

        Status = WaitlistStatus.Promoted;
        PromotedAt = now;
    }
}
