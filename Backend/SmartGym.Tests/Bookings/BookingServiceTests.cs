using SmartGym.Application.Bookings;
using SmartGym.Application.Common.Exceptions;

namespace SmartGym.Tests.Bookings;

public sealed class BookingServiceTests
{
    [Fact]
    public async Task BookAsync_RejectsEmptyIdentifiers()
    {
        var fixture = new Fixture();

        await Assert.ThrowsAsync<ValidationException>(() => fixture.Service.BookAsync(
            Guid.Empty, fixture.ClassId, null, CancellationToken.None));
        await Assert.ThrowsAsync<ValidationException>(() => fixture.Service.BookAsync(
            fixture.MemberId, Guid.Empty, null, CancellationToken.None));

        Assert.False(fixture.MembershipWasChecked);
        Assert.False(fixture.BookWasCalled);
    }

    [Fact]
    public async Task BookAsync_ReturnsNotFoundBeforeMembershipCheck()
    {
        var fixture = new Fixture { ClassSport = null };

        var result = await fixture.Service.BookAsync(
            fixture.MemberId, fixture.ClassId, null, CancellationToken.None);

        Assert.Equal(BookingOutcome.ClassNotFound, result.Outcome);
        Assert.False(fixture.MembershipWasChecked);
    }

    [Fact]
    public async Task BookAsync_RequiresActiveMembership()
    {
        var fixture = new Fixture { HasMembership = false };

        await Assert.ThrowsAsync<SmartGym.Application.Common.Exceptions.ConflictException>(() => fixture.Service.BookAsync(
            fixture.MemberId, fixture.ClassId, null, CancellationToken.None));

        Assert.False(fixture.BookWasCalled);
    }

    [Fact]
    public async Task BookAsync_ReturnsUnavailableWhenClassHasNoSport()
    {
        var fixture = new Fixture { ClassSport = new ClassSportLookup(null) };

        var result = await fixture.Service.BookAsync(
            fixture.MemberId, fixture.ClassId, null, CancellationToken.None);

        Assert.Equal(BookingOutcome.ClassUnavailable, result.Outcome);
        Assert.False(fixture.BookWasCalled);
        Assert.False(fixture.MembershipWasChecked);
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

    [Fact]
    public async Task CancelAsync_RejectsEmptyIdentifiers()
    {
        var fixture = new Fixture();

        await Assert.ThrowsAsync<ValidationException>(() => fixture.Service.CancelAsync(
            Guid.Empty, fixture.ClassId, CancellationToken.None));
        await Assert.ThrowsAsync<ValidationException>(() => fixture.Service.CancelAsync(
            fixture.MemberId, Guid.Empty, CancellationToken.None));

        Assert.False(fixture.CancelWasCalled);
    }

    [Fact]
    public async Task CancelAsync_ForwardsValidatedRequest()
    {
        var fixture = new Fixture();

        var result = await fixture.Service.CancelAsync(
            fixture.MemberId, fixture.ClassId, CancellationToken.None);

        Assert.Equal(BookingOutcome.Cancelled, result.Outcome);
        Assert.True(fixture.CancelWasCalled);
    }

    private sealed class Fixture : IClassBookingRepository, IMembershipAccessReader
    {
        public Guid MemberId { get; } = Guid.NewGuid();
        public Guid ClassId { get; } = Guid.NewGuid();
        public Guid SportId { get; } = Guid.NewGuid();
        public Guid SubscriptionId { get; } = Guid.NewGuid();
        public ClassSportLookup? ClassSport { get; set; }
        public bool HasMembership { get; set; } = true;
        public bool MembershipWasChecked { get; private set; }
        public bool BookWasCalled { get; private set; }
        public bool CancelWasCalled { get; private set; }
        public Guid? CapturedSubscriptionId { get; private set; }
        public BookingService Service { get; }

        public Fixture()
        {
            ClassSport = new ClassSportLookup(SportId);
            Service = new BookingService(this, this);
        }

        public Task<ClassSportLookup?> GetClassSportAsync(Guid classId, CancellationToken cancellationToken) =>
            Task.FromResult(ClassSport);

        public Task<bool> HasActiveAccessAsync(
            Guid memberId,
            Guid sportId,
            Guid? subscriptionId,
            CancellationToken cancellationToken)
        {
            MembershipWasChecked = true;
            return Task.FromResult(HasMembership);
        }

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

        public Task<BookingResult> CancelAsync(Guid memberId, Guid classId, CancellationToken cancellationToken)
        {
            CancelWasCalled = true;
            return Task.FromResult(new BookingResult(BookingOutcome.Cancelled, classId, Guid.NewGuid()));
        }
    }
}
