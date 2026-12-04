namespace SmartGym.Domain.Enrollment;

public sealed class SessionEnrollment
{
    private SessionEnrollment() { }

    public SessionEnrollment(Guid id, Guid enrollmentId, Guid sessionId)
    {
        Id = id;
        EnrollmentId = enrollmentId;
        SessionId = sessionId;
    }

    public Guid Id { get; private set; }
    public Guid EnrollmentId { get; private set; }
    public Guid SessionId { get; private set; }
    public SessionEnrollmentStatus Status { get; private set; } = SessionEnrollmentStatus.Scheduled;

    public void Cancel() => Status = SessionEnrollmentStatus.Cancelled;
    public void Expire() => Status = SessionEnrollmentStatus.Expired;
}
