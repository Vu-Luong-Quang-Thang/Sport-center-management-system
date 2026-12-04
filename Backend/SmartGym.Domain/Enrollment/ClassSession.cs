namespace SmartGym.Domain.Enrollment;

public sealed class ClassSession
{
    private ClassSession() { }

    public ClassSession(Guid id, Guid courseId, DateTimeOffset startsAt, DateTimeOffset endsAt)
    {
        if (endsAt <= startsAt)
            throw new ArgumentException("Session end time must be after its start time.");

        Id = id;
        CourseId = courseId;
        StartsAt = startsAt;
        EndsAt = endsAt;
    }

    public Guid Id { get; private set; }
    public Guid CourseId { get; private set; }
    public DateTimeOffset StartsAt { get; private set; }
    public DateTimeOffset EndsAt { get; private set; }
    public bool IsCancelled { get; private set; }
}
