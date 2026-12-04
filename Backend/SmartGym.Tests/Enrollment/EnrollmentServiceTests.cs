using SmartGym.Application.Enrollment;

namespace SmartGym.Tests.Enrollment;

public sealed class EnrollmentServiceTests
{
    [Fact]
    public async Task EnrollAsync_RejectsMissingIdempotencyKey()
    {
        var fixture = new Fixture();

        await Assert.ThrowsAsync<ArgumentException>(() => fixture.Service.EnrollAsync(
            fixture.MemberId,
            fixture.CourseId,
            " ",
            null,
            CancellationToken.None));
    }

    [Fact]
    public async Task EnrollAsync_ReturnsNotFoundBeforeMembershipCheck()
    {
        var fixture = new Fixture { CourseSportId = null };

        var result = await fixture.Service.EnrollAsync(
            fixture.MemberId,
            fixture.CourseId,
            "request-1",
            null,
            CancellationToken.None);

        Assert.Equal(EnrollmentOutcome.CourseNotFound, result.Outcome);
        Assert.False(fixture.MembershipWasChecked);
    }

    [Fact]
    public async Task EnrollAsync_RequiresActiveMembershipForSport()
    {
        var fixture = new Fixture { HasMembership = false };

        var exception = await Assert.ThrowsAsync<EnrollmentRuleException>(() => fixture.Service.EnrollAsync(
            fixture.MemberId,
            fixture.CourseId,
            "request-2",
            null,
            CancellationToken.None));

        Assert.Contains("active membership", exception.Message, StringComparison.OrdinalIgnoreCase);
        Assert.False(fixture.RepositoryEnrollWasCalled);
    }

    [Fact]
    public async Task EnrollAsync_RejectsScheduleConflict()
    {
        var fixture = new Fixture { HasConflict = true };

        var exception = await Assert.ThrowsAsync<EnrollmentRuleException>(() => fixture.Service.EnrollAsync(
            fixture.MemberId,
            fixture.CourseId,
            "request-3",
            null,
            CancellationToken.None));

        Assert.Contains("conflicts", exception.Message, StringComparison.OrdinalIgnoreCase);
        Assert.False(fixture.RepositoryEnrollWasCalled);
    }

    [Fact]
    public async Task EnrollAsync_ForwardsValidatedRequestToRepository()
    {
        var fixture = new Fixture();

        var result = await fixture.Service.EnrollAsync(
            fixture.MemberId,
            fixture.CourseId,
            "  request-4  ",
            fixture.ActorId,
            CancellationToken.None);

        Assert.Equal(EnrollmentOutcome.Held, result.Outcome);
        Assert.True(fixture.RepositoryEnrollWasCalled);
        Assert.Equal("request-4", fixture.CapturedIdempotencyKey);
        Assert.Equal(fixture.ActorId, fixture.CapturedActorId);
    }

    private sealed class Fixture : IEnrollmentRepository, IMembershipAccessReader, IMemberScheduleConflictReader
    {
        public Guid MemberId { get; } = Guid.NewGuid();
        public Guid CourseId { get; } = Guid.NewGuid();
        public Guid SportId { get; } = Guid.NewGuid();
        public Guid ActorId { get; } = Guid.NewGuid();
        public Guid? CourseSportId { get; set; }
        public bool HasMembership { get; set; } = true;
        public bool HasConflict { get; set; }
        public bool MembershipWasChecked { get; private set; }
        public bool RepositoryEnrollWasCalled { get; private set; }
        public string? CapturedIdempotencyKey { get; private set; }
        public Guid? CapturedActorId { get; private set; }
        public EnrollmentService Service { get; }

        public Fixture()
        {
            CourseSportId = SportId;
            Service = new EnrollmentService(this, this, this);
        }

        public Task<Guid?> GetCourseSportIdAsync(Guid courseId, CancellationToken cancellationToken) =>
            Task.FromResult(CourseSportId);

        public Task<bool> HasActiveAccessAsync(Guid memberId, Guid sportId, CancellationToken cancellationToken)
        {
            MembershipWasChecked = true;
            return Task.FromResult(HasMembership);
        }

        public Task<bool> HasConflictAsync(Guid memberId, Guid courseId, CancellationToken cancellationToken) =>
            Task.FromResult(HasConflict);

        public Task<EnrollmentResult> EnrollAsync(
            Guid memberId,
            Guid courseId,
            string idempotencyKey,
            Guid? assistedByUserId,
            CancellationToken cancellationToken)
        {
            RepositoryEnrollWasCalled = true;
            CapturedIdempotencyKey = idempotencyKey;
            CapturedActorId = assistedByUserId;
            return Task.FromResult(new EnrollmentResult(EnrollmentOutcome.Held, courseId, Guid.NewGuid()));
        }

        public Task<EnrollmentResult> CancelAsync(
            Guid memberId,
            Guid courseId,
            Guid? assistedByUserId,
            CancellationToken cancellationToken) => throw new NotSupportedException();

        public Task<bool> ConfirmAsync(Guid enrollmentId, DateTimeOffset confirmedAt, CancellationToken cancellationToken) =>
            throw new NotSupportedException();
    }
}
