using SmartGym.Application.Bookings;

namespace SmartGym.Tests.Bookings;

public sealed class BookingServiceTests
{
    [Fact]
    public async Task BookAsync_ReturnsNotFoundBeforeMembershipCheck()
    {
        var fixture = new Fixture { ClassSportId = null };

        var result = await fixture.Service.BookAsync(
            fixture.MemberId, fixture.ClassId, null, CancellationToken.None);

        Assert.Equal(BookingOutcome.ClassNotFound, result.Outcome);
        Assert.False(fixture.MembershipWasChecked);
    }

    [Fact]
    public async Task BookAsync_RequiresActiveMembership()
    {
        var fixture = new Fixture { HasMembership = false };

        await Assert.ThrowsAsync<BookingRuleException>(() => fixture.Service.BookAsync(
            fixture.MemberId, fixture.ClassId, null, CancellationToken.None));

        Assert.False(fixture.BookWasCalled);
    }

    [Fact]
    public async Task BookAsync_RejectsScheduleConflict()
    {
        var fixture = new Fixture { HasConflict = true };

        await Assert.ThrowsAsync<BookingRuleException>(() => fixture.Service.BookAsync(
            fixture.MemberId, fixture.ClassId, null, CancellationToken.None));

        Assert.False(fixture.BookWasCalled);
    }

    [Fact]
    public async Task BookAsync_ForwardsValidatedRequest()
    {
        var fixture = new Fixture();

        var result = await fixture.Service.BookAsync(
            fixture.MemberId, fixture.ClassId, fixture.SubscriptionId, CancellationToken.None);

        Assert.Equal(BookingOutcome.Confirmed, result.Outcome);
        Assert.True(fixture.BookWasCalled);
        Assert.Equal(fixture.SubscriptionId, fixture.CapturedSubscriptionId);
    }

    private sealed class Fixture : IClassBookingRepository, IMembershipAccessReader
    {
        public Guid MemberId { get; } = Guid.NewGuid();
        public Guid ClassId { get; } = Guid.NewGuid();
        public Guid SportId { get; } = Guid.NewGuid();
        public Guid SubscriptionId { get; } = Guid.NewGuid();
        public Guid? ClassSportId { get; set; }
        public bool HasMembership { get; set; } = true;
        public bool HasConflict { get; set; }
        public bool MembershipWasChecked { get; private set; }
        public bool BookWasCalled { get; private set; }
        public Guid? CapturedSubscriptionId { get; private set; }
        public BookingService Service { get; }

        public Fixture()
        {
            ClassSportId = SportId;
            Service = new BookingService(this, this);
        }

        public Task<Guid?> GetClassSportIdAsync(Guid classId, CancellationToken cancellationToken) =>
            Task.FromResult(ClassSportId);

        public Task<bool> HasActiveAccessAsync(
            Guid memberId,
            Guid sportId,
            Guid? subscriptionId,
            CancellationToken cancellationToken)
        {
            MembershipWasChecked = true;
            return Task.FromResult(HasMembership);
        }

        public Task<bool> HasScheduleConflictAsync(Guid memberId, Guid classId, CancellationToken cancellationToken) =>
            Task.FromResult(HasConflict);

        public Task<BookingResult> BookAsync(
            Guid memberId,
            Guid classId,
            Guid? subscriptionId,
            CancellationToken cancellationToken)
        {
            BookWasCalled = true;
            CapturedSubscriptionId = subscriptionId;
            return Task.FromResult(new BookingResult(BookingOutcome.Confirmed, classId, Guid.NewGuid()));
        }

        public Task<BookingResult> CancelAsync(Guid memberId, Guid classId, CancellationToken cancellationToken) =>
            throw new NotSupportedException();
    }
}
