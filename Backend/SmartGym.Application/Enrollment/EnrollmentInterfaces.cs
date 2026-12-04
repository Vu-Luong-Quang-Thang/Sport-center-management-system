namespace SmartGym.Application.Enrollment;

public interface IMembershipAccessReader
{
    Task<bool> HasActiveAccessAsync(Guid memberId, Guid sportId, CancellationToken cancellationToken);
}

public interface IMemberScheduleConflictReader
{
    Task<bool> HasConflictAsync(Guid memberId, Guid courseId, CancellationToken cancellationToken);
}

public interface IEnrollmentRepository
{
    Task<Guid?> GetCourseSportIdAsync(Guid courseId, CancellationToken cancellationToken);
    Task<EnrollmentResult> EnrollAsync(
        Guid memberId,
        Guid courseId,
        string idempotencyKey,
        Guid? assistedByUserId,
        CancellationToken cancellationToken);
    Task<EnrollmentResult> CancelAsync(
        Guid memberId,
        Guid courseId,
        Guid? assistedByUserId,
        CancellationToken cancellationToken);
    Task<bool> ConfirmAsync(Guid enrollmentId, DateTimeOffset confirmedAt, CancellationToken cancellationToken);
}

public interface IPersonalScheduleReader
{
    Task<IReadOnlyList<ScheduleEntry>> GetMemberScheduleAsync(Guid memberId, CancellationToken cancellationToken);
    Task<IReadOnlyList<ScheduleEntry>> GetCoachScheduleAsync(Guid coachId, CancellationToken cancellationToken);
    Task<IReadOnlyList<ScheduleEntry>> GetManagerScheduleAsync(CancellationToken cancellationToken);
}
