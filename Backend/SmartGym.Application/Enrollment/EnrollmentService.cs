namespace SmartGym.Application.Enrollment;

public sealed class EnrollmentService(
    IEnrollmentRepository repository,
    IMembershipAccessReader membershipAccess,
    IMemberScheduleConflictReader scheduleConflicts)
{
    public async Task<EnrollmentResult> EnrollAsync(
        Guid memberId,
        Guid courseId,
        string idempotencyKey,
        Guid? assistedByUserId,
        CancellationToken cancellationToken)
    {
        if (memberId == Guid.Empty || courseId == Guid.Empty)
            throw new ArgumentException("Member and course identifiers are required.");

        var normalizedKey = idempotencyKey?.Trim();
        if (string.IsNullOrWhiteSpace(normalizedKey) || normalizedKey.Length > 100)
            throw new ArgumentException("A valid idempotency key of at most 100 characters is required.");

        var sportId = await repository.GetCourseSportIdAsync(courseId, cancellationToken);
        if (sportId is null)
            return new EnrollmentResult(EnrollmentOutcome.CourseNotFound, courseId);

        if (!await membershipAccess.HasActiveAccessAsync(memberId, sportId.Value, cancellationToken))
            throw new EnrollmentRuleException("An active membership covering this sport is required.");

        if (await scheduleConflicts.HasConflictAsync(memberId, courseId, cancellationToken))
            throw new EnrollmentRuleException("The course conflicts with the member's current schedule.");

        return await repository.EnrollAsync(
            memberId,
            courseId,
            normalizedKey,
            assistedByUserId,
            cancellationToken);
    }

    public Task<EnrollmentResult> CancelAsync(
        Guid memberId,
        Guid courseId,
        Guid? assistedByUserId,
        CancellationToken cancellationToken) =>
        repository.CancelAsync(memberId, courseId, assistedByUserId, cancellationToken);
}

public sealed class EnrollmentRuleException(string message) : InvalidOperationException(message);
