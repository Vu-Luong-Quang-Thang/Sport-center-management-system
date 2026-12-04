namespace SmartGym.Domain.Enrollment;

public sealed class CourseEnrollment
{
    private CourseEnrollment() { }

    public CourseEnrollment(
        Guid id,
        Guid courseId,
        Guid memberId,
        string idempotencyKey,
        DateTimeOffset createdAt,
        DateTimeOffset heldUntil)
    {
        if (string.IsNullOrWhiteSpace(idempotencyKey))
            throw new ArgumentException("Idempotency key is required.", nameof(idempotencyKey));

        Id = id;
        CourseId = courseId;
        MemberId = memberId;
        IdempotencyKey = idempotencyKey.Trim();
        CreatedAt = createdAt;
        HeldUntil = heldUntil;
        Status = EnrollmentStatus.Held;
    }

    public Guid Id { get; private set; }
    public Guid CourseId { get; private set; }
    public Guid MemberId { get; private set; }
    public string IdempotencyKey { get; private set; } = string.Empty;
    public EnrollmentStatus Status { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? HeldUntil { get; private set; }
    public DateTimeOffset? ConfirmedAt { get; private set; }
    public DateTimeOffset? CancelledAt { get; private set; }
    public Guid? AssistedByUserId { get; private set; }
    public ICollection<SessionEnrollment> SessionEnrollments { get; private set; } = new List<SessionEnrollment>();

    public bool OccupiesSeat => Status is EnrollmentStatus.Held or EnrollmentStatus.Confirmed;

    public void MarkAssisted(Guid actorId) => AssistedByUserId = actorId;

    public void Confirm(DateTimeOffset now)
    {
        if (Status != EnrollmentStatus.Held || HeldUntil <= now)
            throw new InvalidOperationException("Only a valid hold can be confirmed.");

        Status = EnrollmentStatus.Confirmed;
        ConfirmedAt = now;
        HeldUntil = null;
    }

    public void Cancel(DateTimeOffset now)
    {
        if (!OccupiesSeat)
            throw new InvalidOperationException("Only an active enrollment can be cancelled.");

        Status = EnrollmentStatus.Cancelled;
        CancelledAt = now;
        HeldUntil = null;
    }

    public void Expire(DateTimeOffset now)
    {
        if (Status != EnrollmentStatus.Held || HeldUntil > now)
            return;

        Status = EnrollmentStatus.Expired;
        HeldUntil = null;
    }
}
