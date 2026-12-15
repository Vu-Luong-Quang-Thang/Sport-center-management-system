using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Memberships;
using SmartGym.Application.Users;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Tests.Memberships;

public sealed class SubscriptionServiceTests
{
    [Fact]
    public async Task SubscribeAsync_RequiresPackageStillOnSaleAndCreatesPendingSubscription()
    {
        var package = CreatePackage();
        var repository = new FakeSubscriptionRepository();
        var service = CreateService(repository, new FakePackageRepository(package), new FakeAuditWriter(), Guid.NewGuid(), RoleNames.Member);

        var result = await service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, "monthly", "cash"));

        Assert.Equal(package.Id, result.PackageId);
        Assert.Equal(250_000m, result.TotalAmount);
        Assert.Equal("pending", result.PaymentStatus);
        Assert.Equal(CenterTime.ToLocal(DateTime.UtcNow).Date.AddMonths(1), result.EndDate.Date);
        Assert.Single(repository.Items);
        Assert.Single(repository.Items[0].Sports);
    }

    [Fact]
    public async Task SubscribeAsync_QuantityExtendsTermAndTotalsPrice()
    {
        var package = CreatePackage();
        var repository = new FakeSubscriptionRepository();
        var service = CreateService(repository, new FakePackageRepository(package), new FakeAuditWriter(), Guid.NewGuid(), RoleNames.Member);

        var result = await service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, "monthly", "cash", Quantity: 3));

        Assert.Equal(712_500m, result.TotalAmount);
        Assert.Equal(CenterTime.ToLocal(DateTime.UtcNow).Date.AddMonths(3), result.EndDate.Date);
        Assert.Equal(3, repository.Items.Single().Quantity);
        Assert.Equal(3, repository.Items.Single().DurationMonths);
        Assert.Equal(5m, repository.Items.Single().DiscountPct);
        Assert.Equal(37_500m, repository.Items.Single().DiscountAmount);
    }

    [Theory]
    [InlineData(RoleNames.CenterManager)]
    [InlineData(RoleNames.Receptionist)]
    [InlineData(RoleNames.Coach)]
    public async Task SubscribeAsync_RejectsNonMemberRoles(string role)
    {
        var repository = new FakeSubscriptionRepository();
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), new FakeAuditWriter(), Guid.NewGuid(), role);

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            service.SubscribeAsync(new SubscriptionWriteRequest("yoga", "monthly", "cash")));

        Assert.Empty(repository.Items);
    }

    [Fact]
    public async Task SubscribeAsync_RejectsInvalidPaymentMethod()
    {
        var service = CreateService(new FakeSubscriptionRepository(), new FakePackageRepository(CreatePackage()), new FakeAuditWriter(), Guid.NewGuid(), RoleNames.Member);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.SubscribeAsync(new SubscriptionWriteRequest("yoga", "monthly", "vietqr")));
    }

    [Fact]
    public async Task SubscribeAsync_RejectsPackageThatIsNotOnSale()
    {
        var unavailable = CreatePackage();
        unavailable.Status = false;
        var service = CreateService(new FakeSubscriptionRepository(), new FakePackageRepository(unavailable), new FakeAuditWriter(), Guid.NewGuid(), RoleNames.Member);

        await Assert.ThrowsAsync<SmartGym.Application.Common.Exceptions.NotFoundException>(() =>
            service.SubscribeAsync(new SubscriptionWriteRequest(unavailable.Id, "monthly", "cash")));
    }

    [Fact]
    public async Task SubscribeAsync_RejectsInactiveAccount()
    {
        var package = CreatePackage();
        var currentUser = new User { Id = Guid.NewGuid(), Status = false };
        var repository = new FakeSubscriptionRepository();
        var service = CreateService(repository, new FakePackageRepository(package), new FakeAuditWriter(), currentUser.Id, RoleNames.Member, currentUser);

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, "monthly", "cash")));

        Assert.Empty(repository.Items);
    }

    [Fact]
    public async Task SubscribeAsync_RejectsZeroPriceForSelectedPeriod()
    {
        var package = CreatePackage();
        package.YearlyPrice = 0m;
        var repository = new FakeSubscriptionRepository();
        var service = CreateService(repository, new FakePackageRepository(package), new FakeAuditWriter(), Guid.NewGuid(), RoleNames.Member);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, "yearly", "cash")));

        Assert.Empty(repository.Items);
    }

    [Fact]
    public async Task RenewAsync_CreatesNextPeriodAfterCurrentEndDate()
    {
        var package = CreatePackage();
        var current = new Subscription
        {
            UserId = Guid.NewGuid(),
            PackageId = package.Id,
            Package = package,
            StartDate = DateTime.UtcNow.Date.AddMonths(-1),
            EndDate = DateTime.UtcNow.Date.AddMonths(2),
            PaymentStatus = "completed"
        };
        var originalEndDate = current.EndDate;
        var repository = new FakeSubscriptionRepository(current);
        var service = CreateService(repository, new FakePackageRepository(package), new FakeAuditWriter(), current.UserId, RoleNames.Member);

        var renewal = await service.RenewAsync(current.Id, new SubscriptionRenewalRequest("yearly", "bank_transfer"));

        Assert.Equal(current.EndDate.Date.AddDays(1), renewal.StartDate.Date);
        Assert.Equal(current.EndDate.Date.AddDays(1).AddYears(1), renewal.EndDate.Date);
        Assert.Equal("pending", renewal.PaymentStatus);
        Assert.Equal(2, repository.Items.Count);
        Assert.Equal(originalEndDate, current.EndDate);
    }

    [Theory]
    [InlineData("monthly", 13)]
    [InlineData("yearly", 4)]
    public async Task SubscribeAsync_RejectsQuantityAboveBillingPeriodLimit(string period, int quantity)
    {
        var package = CreatePackage();
        var repository = new FakeSubscriptionRepository();
        var service = CreateService(repository, new FakePackageRepository(package), new FakeAuditWriter(), Guid.NewGuid(), RoleNames.Member);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, period, "cash", quantity)));

        Assert.Empty(repository.Items);
    }

    [Fact]
    public async Task SubscribeAsync_AppliesTenPercentBulkDiscountAtSixMonthlyPeriods()
    {
        var package = CreatePackage();
        var repository = new FakeSubscriptionRepository();
        var service = CreateService(repository, new FakePackageRepository(package), new FakeAuditWriter(), Guid.NewGuid(), RoleNames.Member);

        var result = await service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, "monthly", "cash", 6));

        Assert.Equal(1_350_000m, result.TotalAmount);
        Assert.Equal(10m, repository.Items.Single().DiscountPct);
        Assert.Equal(150_000m, repository.Items.Single().DiscountAmount);
    }

    [Fact]
    public async Task SubscribeAsync_RejectsDuplicatePendingPackageRequest()
    {
        var package = CreatePackage();
        var userId = Guid.NewGuid();
        var pending = CreateSubscription(SubscriptionPaymentStatuses.Pending, userId);
        var repository = new FakeSubscriptionRepository(pending);
        var service = CreateService(repository, new FakePackageRepository(package), new FakeAuditWriter(), userId, RoleNames.Member);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, "monthly", "cash")));

        Assert.Single(repository.Items);
    }

    [Fact]
    public async Task SubscribeAsync_RejectsNewTermThatOverlapsActiveSubscription()
    {
        var package = CreatePackage();
        var userId = Guid.NewGuid();
        var active = CreateSubscription(SubscriptionPaymentStatuses.Completed, userId);
        var repository = new FakeSubscriptionRepository(active);
        var service = CreateService(repository, new FakePackageRepository(package), new FakeAuditWriter(), userId, RoleNames.Member);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, "monthly", "cash")));

        Assert.Single(repository.Items);
    }

    [Fact]
    public async Task SubscriptionRepository_RejectsOverlapAndAllowsAdjacentMembership()
    {
        using var db = new SmartGym.Infrastructure.Persistence.SmartGymDbContext(
            new Microsoft.EntityFrameworkCore.DbContextOptionsBuilder<SmartGym.Infrastructure.Persistence.SmartGymDbContext>()
                .UseInMemoryDatabase($"subscription-overlap-{Guid.NewGuid()}")
                .Options);
        var repository = new SmartGym.Infrastructure.Memberships.SubscriptionRepository(db);
        var userId = Guid.NewGuid();
        var start = CenterTime.ToLocal(DateTime.UtcNow).Date;
        var first = CreateSubscription(SubscriptionPaymentStatuses.Pending, userId);
        first.StartDate = start;
        first.EndDate = start.AddMonths(1);

        Assert.True(await repository.TryAddWithoutOverlappingMembershipAsync(first, start, start.AddMonths(1)));

        var overlapping = CreateSubscription(SubscriptionPaymentStatuses.Pending, userId);
        overlapping.StartDate = start.AddDays(10);
        overlapping.EndDate = start.AddMonths(2);
        Assert.False(await repository.TryAddWithoutOverlappingMembershipAsync(overlapping, overlapping.StartDate, overlapping.EndDate));

        var adjacent = CreateSubscription(SubscriptionPaymentStatuses.Pending, userId);
        adjacent.StartDate = first.EndDate.AddDays(1);
        adjacent.EndDate = adjacent.StartDate.AddMonths(1);
        Assert.True(await repository.TryAddWithoutOverlappingMembershipAsync(adjacent, adjacent.StartDate, adjacent.EndDate));
        Assert.Equal(2, await db.Subscriptions.CountAsync());
    }

    [Fact]
    public async Task UpgradeAsync_CreatesPendingUpgradeWithProratedCreditAndKeepsOldMembershipUntilPaid()
    {
        var oldPackage = CreatePackage();
        oldPackage.TierRank = 1;
        var targetPackage = CreatePackage();
        targetPackage.Id = "premium";
        targetPackage.Name = "Premium";
        targetPackage.TierRank = 2;
        targetPackage.MonthlyPrice = 500_000m;
        var current = CreateSubscription(SubscriptionPaymentStatuses.Completed, Guid.NewGuid());
        current.Package = oldPackage;
        current.PackageId = oldPackage.Id;
        current.TotalAmount = 300_000m;
        current.StartDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(-15);
        current.EndDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(15);
        var repository = new FakeSubscriptionRepository(current);
        var service = CreateService(repository, new FakePackageRepository(oldPackage, targetPackage), new FakeAuditWriter(), current.UserId, RoleNames.Member);

        var result = await service.UpgradeAsync(current.Id, new SubscriptionUpgradeRequest(targetPackage.Id, "monthly"));

        var upgrade = repository.Items.Single(x => x.Id == result.Id);
        Assert.Equal(SubscriptionChangeTypes.Upgrade, upgrade.ChangeType);
        Assert.Equal(current.Id, upgrade.PreviousSubscriptionId);
        Assert.InRange(upgrade.CreditApplied, 1m, 299_999m);
        Assert.Equal(500_000m - upgrade.CreditApplied, result.TotalAmount);
        Assert.Equal(SubscriptionPaymentStatuses.Pending, result.PaymentStatus);
        Assert.Equal(SubscriptionPaymentStatuses.Completed, current.PaymentStatus);
    }

    [Fact]
    public async Task UpgradeAsync_RejectsAnotherPendingUpgradeForTheSameSubscription()
    {
        var oldPackage = CreatePackage();
        oldPackage.TierRank = 1;
        var targetPackage = CreatePackage();
        targetPackage.Id = "premium";
        targetPackage.TierRank = 2;
        var current = CreateSubscription(SubscriptionPaymentStatuses.Completed, Guid.NewGuid());
        current.Package = oldPackage;
        current.PackageId = oldPackage.Id;
        var existingUpgrade = CreateSubscription(SubscriptionPaymentStatuses.Pending, current.UserId);
        existingUpgrade.ChangeType = SubscriptionChangeTypes.Upgrade;
        existingUpgrade.PreviousSubscriptionId = current.Id;
        var repository = new FakeSubscriptionRepository(current, existingUpgrade);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(oldPackage, targetPackage), audit, current.UserId, RoleNames.Member);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.UpgradeAsync(current.Id, new SubscriptionUpgradeRequest(targetPackage.Id, "monthly")));

        Assert.Equal(2, repository.Items.Count);
        Assert.Empty(repository.UpgradeAuditLogs);
        Assert.Empty(audit.Items);
    }

    [Fact]
    public async Task PreviewUpgradeAsync_ReturnsProrationWithoutCreatingPendingSubscription()
    {
        var oldPackage = CreatePackage();
        oldPackage.TierRank = 1;
        var targetPackage = CreatePackage();
        targetPackage.Id = "premium";
        targetPackage.Name = "Premium";
        targetPackage.TierRank = 2;
        targetPackage.MonthlyPrice = 500_000m;
        var current = CreateSubscription(SubscriptionPaymentStatuses.Completed, Guid.NewGuid());
        current.Package = oldPackage;
        current.PackageId = oldPackage.Id;
        current.TotalAmount = 300_000m;
        current.StartDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(-15);
        current.EndDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(15);
        var repository = new FakeSubscriptionRepository(current);
        var service = CreateService(repository, new FakePackageRepository(oldPackage, targetPackage), new FakeAuditWriter(), current.UserId, RoleNames.Member);

        var quote = await service.PreviewUpgradeAsync(current.Id, new SubscriptionUpgradeRequest(targetPackage.Id, "monthly"));

        Assert.Equal(500_000m, quote.NewPackagePrice);
        Assert.InRange(quote.CreditApplied, 1m, 299_999m);
        Assert.Equal(quote.NewPackagePrice - quote.CreditApplied, quote.AmountDue);
        Assert.Single(repository.Items);
        Assert.Equal(SubscriptionPaymentStatuses.Completed, current.PaymentStatus);
    }

    [Fact]
    public async Task PreviewUpgradeAsync_RoundsUsedValueFirstAccordingToProrationFormula()
    {
        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        var oldPackage = CreatePackage();
        oldPackage.TierRank = 1;
        var targetPackage = CreatePackage();
        targetPackage.Id = "premium";
        targetPackage.Name = "Premium";
        targetPackage.TierRank = 2;
        targetPackage.MonthlyPrice = 890_000m;
        var current = CreateSubscription(SubscriptionPaymentStatuses.Completed, Guid.NewGuid());
        current.Package = oldPackage;
        current.PackageId = oldPackage.Id;
        current.TotalAmount = 490_000m;
        current.StartDate = today.AddDays(-9);
        current.EndDate = current.StartDate.AddDays(29);
        var repository = new FakeSubscriptionRepository(current);
        var service = CreateService(repository, new FakePackageRepository(oldPackage, targetPackage), new FakeAuditWriter(), current.UserId, RoleNames.Member);

        var quote = await service.PreviewUpgradeAsync(current.Id, new SubscriptionUpgradeRequest(targetPackage.Id, "monthly"));

        Assert.Equal(326_667m, quote.CreditApplied);
        Assert.Equal(563_333m, quote.AmountDue);
    }

    [Fact]
    public async Task CancelAsync_EndsSubscriptionAndWritesAudit()
    {
        var subscription = new Subscription
        {
            UserId = Guid.NewGuid(),
            PackageId = "yoga",
            StartDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(-1),
            EndDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddMonths(1),
            AutoRenew = true,
            PaymentStatus = "completed"
        };
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(), audit, Guid.NewGuid(), RoleNames.CenterManager);

        var result = await service.CancelAsync(subscription.Id);

        Assert.False(result.IsActive);
        Assert.False(subscription.AutoRenew);
        Assert.Equal("cancelled", result.PaymentStatus);
        using var oldValue = System.Text.Json.JsonDocument.Parse(audit.Items[0].OldValue!);
        using var newValue = System.Text.Json.JsonDocument.Parse(audit.Items[0].NewValue!);
        Assert.Equal("completed", oldValue.RootElement.GetProperty("paymentStatus").GetString());
        Assert.Equal("cancelled", newValue.RootElement.GetProperty("paymentStatus").GetString());
        Assert.Equal(CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(-1), subscription.EndDate.Date);
        Assert.Single(audit.Items);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Fact]
    public async Task CancelAsync_RejectsMemberCancellingCompletedSubscription()
    {
        var subscription = new Subscription
        {
            UserId = Guid.NewGuid(),
            PackageId = "yoga",
            StartDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(-1),
            EndDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddMonths(1),
            AutoRenew = true,
            PaymentStatus = SubscriptionPaymentStatuses.Completed
        };
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(), audit, subscription.UserId, RoleNames.Member);

        await Assert.ThrowsAsync<ForbiddenException>(() => service.CancelAsync(subscription.Id));

        Assert.Equal(SubscriptionPaymentStatuses.Completed, subscription.PaymentStatus);
        Assert.Empty(audit.Items);
        Assert.Equal(0, repository.SaveChangesCount);
    }

    [Fact]
    public async Task CancelAsync_FuturePendingSubscriptionClampsEndDateToStartDate()
    {
        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        var subscription = new Subscription
        {
            UserId = Guid.NewGuid(),
            PackageId = "yoga",
            StartDate = today.AddDays(30),
            EndDate = today.AddDays(60),
            PaymentStatus = SubscriptionPaymentStatuses.Pending
        };
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), audit, subscription.UserId, RoleNames.Member);

        var result = await service.CancelAsync(subscription.Id);

        Assert.Equal(SubscriptionPaymentStatuses.Cancelled, result.PaymentStatus);
        Assert.Equal(subscription.StartDate.Date, result.EndDate.Date);
    }

    [Theory]
    [InlineData(SubscriptionPaymentStatuses.Suspended)]
    [InlineData(SubscriptionPaymentStatuses.Cancelled)]
    public async Task RenewAsync_RejectsSuspendedAndCancelledSubscriptions(string status)
    {
        var subscription = CreateSubscription(status, Guid.NewGuid());
        var repository = new FakeSubscriptionRepository(subscription);
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), new FakeAuditWriter(), subscription.UserId, RoleNames.Member);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.RenewAsync(subscription.Id, new SubscriptionRenewalRequest("monthly")));

        Assert.Single(repository.Items);
    }

    [Fact]
    public async Task RenewAsync_ExpiredSubscriptionCreatesNewPeriodStartingToday()
    {
        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        var package = CreatePackage();
        var current = CreateSubscription(SubscriptionPaymentStatuses.Expired, Guid.NewGuid());
        current.EndDate = today.AddDays(-1);
        var repository = new FakeSubscriptionRepository(current);
        var service = CreateService(repository, new FakePackageRepository(package), new FakeAuditWriter(), current.UserId, RoleNames.Member);

        var renewal = await service.RenewAsync(current.Id, new SubscriptionRenewalRequest("monthly", "cash"));

        Assert.Equal(today, renewal.StartDate.Date);
        Assert.Equal(today.AddMonths(1), renewal.EndDate.Date);
        Assert.Equal(SubscriptionPaymentStatuses.Pending, renewal.PaymentStatus);
        Assert.Equal(2, repository.Items.Count);
        Assert.Equal(SubscriptionPaymentStatuses.Expired, current.PaymentStatus);
    }

    [Fact]
    public async Task SuspendAsync_ActivePaidSubscriptionKeepsDatesAndWritesAudit()
    {
        var managerId = Guid.NewGuid();
        var subscription = CreateSubscription(SubscriptionPaymentStatuses.Completed, Guid.NewGuid());
        subscription.AutoRenew = true;
        var originalStartDate = subscription.StartDate;
        var originalEndDate = subscription.EndDate;
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), audit, managerId, RoleNames.CenterManager);

        var result = await service.SuspendAsync(subscription.Id);

        Assert.Equal(SubscriptionPaymentStatuses.Suspended, result.PaymentStatus);
        Assert.False(result.IsActive);
        Assert.Equal(originalStartDate, subscription.StartDate);
        Assert.Equal(originalEndDate, subscription.EndDate);
        Assert.True(subscription.AutoRenew);
        Assert.Equal(1, repository.SaveChangesCount);
        Assert.Single(audit.Items);
        Assert.Equal(managerId, audit.Items[0].ActorId);
        Assert.Equal("subscription.suspended", audit.Items[0].Action);
        AssertAuditState(audit.Items[0], SubscriptionPaymentStatuses.Completed, SubscriptionPaymentStatuses.Suspended, originalEndDate);
    }

    [Theory]
    [InlineData(RoleNames.Receptionist)]
    [InlineData(RoleNames.Coach)]
    [InlineData(RoleNames.Member)]
    public async Task SuspendAsync_RequiresCenterManager(string role)
    {
        var subscription = CreateSubscription(SubscriptionPaymentStatuses.Completed, Guid.NewGuid());
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), audit, Guid.NewGuid(), role);

        await Assert.ThrowsAsync<ForbiddenException>(() => service.SuspendAsync(subscription.Id));

        Assert.Equal(SubscriptionPaymentStatuses.Completed, subscription.PaymentStatus);
        Assert.Empty(audit.Items);
        Assert.Equal(0, repository.SaveChangesCount);
    }

    [Theory]
    [InlineData(SubscriptionPaymentStatuses.Pending)]
    [InlineData(SubscriptionPaymentStatuses.Cancelled)]
    [InlineData(SubscriptionPaymentStatuses.Expired)]
    public async Task SuspendAsync_RejectsNonActiveSubscriptionStatuses(string status)
    {
        var subscription = CreateSubscription(status, Guid.NewGuid());
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), audit, Guid.NewGuid(), RoleNames.CenterManager);

        await Assert.ThrowsAsync<ConflictException>(() => service.SuspendAsync(subscription.Id));

        Assert.Equal(status, subscription.PaymentStatus);
        Assert.Empty(audit.Items);
        Assert.Equal(0, repository.SaveChangesCount);
    }

    [Fact]
    public async Task SuspendAsync_RejectsPaidSubscriptionOutsideItsDateRange()
    {
        var subscription = CreateSubscription(SubscriptionPaymentStatuses.Completed, Guid.NewGuid());
        subscription.StartDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(1);
        var repository = new FakeSubscriptionRepository(subscription);
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), new FakeAuditWriter(), Guid.NewGuid(), RoleNames.CenterManager);

        await Assert.ThrowsAsync<ConflictException>(() => service.SuspendAsync(subscription.Id));

        Assert.Equal(SubscriptionPaymentStatuses.Completed, subscription.PaymentStatus);
        Assert.Equal(0, repository.SaveChangesCount);
    }

    [Fact]
    public async Task SuspendAsync_RepeatedCallDoesNotWriteDuplicateAudit()
    {
        var subscription = CreateSubscription(SubscriptionPaymentStatuses.Completed, Guid.NewGuid());
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), audit, Guid.NewGuid(), RoleNames.CenterManager);

        await service.SuspendAsync(subscription.Id);
        var secondResult = await service.SuspendAsync(subscription.Id);

        Assert.Equal(SubscriptionPaymentStatuses.Suspended, secondResult.PaymentStatus);
        Assert.Equal(1, repository.SaveChangesCount);
        Assert.Single(audit.Items);
    }

    [Fact]
    public async Task ReactivateAsync_SuspendedSubscriptionStillInDateRangeRestoresCompletedAndKeepsDates()
    {
        var managerId = Guid.NewGuid();
        var subscription = CreateSubscription(SubscriptionPaymentStatuses.Suspended, Guid.NewGuid());
        var originalStartDate = subscription.StartDate;
        var originalEndDate = subscription.EndDate;
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), audit, managerId, RoleNames.CenterManager);

        var result = await service.ReactivateAsync(subscription.Id);

        Assert.Equal(SubscriptionPaymentStatuses.Completed, result.PaymentStatus);
        Assert.True(result.IsActive);
        Assert.Equal(originalStartDate, subscription.StartDate);
        Assert.Equal(originalEndDate, subscription.EndDate);
        Assert.Equal(1, repository.SaveChangesCount);
        Assert.Single(audit.Items);
        Assert.Equal(managerId, audit.Items[0].ActorId);
        Assert.Equal("subscription.reactivated", audit.Items[0].Action);
        AssertAuditState(audit.Items[0], SubscriptionPaymentStatuses.Suspended, SubscriptionPaymentStatuses.Completed, originalEndDate);
    }

    [Theory]
    [InlineData(SubscriptionPaymentStatuses.Completed)]
    [InlineData(SubscriptionPaymentStatuses.Cancelled)]
    [InlineData(SubscriptionPaymentStatuses.Expired)]
    public async Task ReactivateAsync_RejectsStatesOtherThanSuspended(string status)
    {
        var subscription = CreateSubscription(status, Guid.NewGuid());
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), audit, Guid.NewGuid(), RoleNames.CenterManager);

        await Assert.ThrowsAsync<ConflictException>(() => service.ReactivateAsync(subscription.Id));

        Assert.Equal(status, subscription.PaymentStatus);
        Assert.Empty(audit.Items);
        Assert.Equal(0, repository.SaveChangesCount);
    }

    [Fact]
    public async Task ReactivateAsync_RejectsSuspendedSubscriptionThatHasExpired()
    {
        var subscription = CreateSubscription(SubscriptionPaymentStatuses.Suspended, Guid.NewGuid());
        subscription.EndDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(-1);
        var repository = new FakeSubscriptionRepository(subscription);
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), new FakeAuditWriter(), Guid.NewGuid(), RoleNames.CenterManager);

        await Assert.ThrowsAsync<ConflictException>(() => service.ReactivateAsync(subscription.Id));

        Assert.Equal(SubscriptionPaymentStatuses.Suspended, subscription.PaymentStatus);
        Assert.Equal(0, repository.SaveChangesCount);
    }

    [Fact]
    public async Task CancelAsync_RepeatedCallIsIdempotentAndDoesNotDuplicateAudit()
    {
        var subscription = CreateSubscription(SubscriptionPaymentStatuses.Completed, Guid.NewGuid());
        subscription.AutoRenew = true;
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), audit, Guid.NewGuid(), RoleNames.CenterManager);

        await service.CancelAsync(subscription.Id);
        var cancelledEndDate = subscription.EndDate;
        var result = await service.CancelAsync(subscription.Id);

        Assert.Equal(SubscriptionPaymentStatuses.Cancelled, result.PaymentStatus);
        Assert.Equal(CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(-1), cancelledEndDate.Date);
        Assert.Equal(cancelledEndDate, subscription.EndDate);
        Assert.False(subscription.AutoRenew);
        Assert.Single(audit.Items);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Theory]
    [InlineData(SubscriptionPaymentStatuses.Expired)]
    [InlineData(SubscriptionPaymentStatuses.Completed)]
    public async Task CancelAsync_DoesNotOverwriteAlreadyEndedSubscription(string status)
    {
        var subscription = CreateSubscription(status, Guid.NewGuid());
        subscription.EndDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(-1);
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), audit, subscription.UserId, RoleNames.Member);

        var result = await service.CancelAsync(subscription.Id);

        Assert.Equal(status, result.PaymentStatus);
        Assert.Equal(CenterTime.ToLocal(DateTime.UtcNow).Date.AddDays(-1), subscription.EndDate.Date);
        Assert.Empty(audit.Items);
        Assert.Equal(0, repository.SaveChangesCount);
    }

    [Fact]
    public async Task CancelAsync_PendingSubscriptionCanBeCancelledWithoutPasswordOrPaymentMutation()
    {
        var subscription = CreateSubscription(SubscriptionPaymentStatuses.Pending, Guid.NewGuid());
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(CreatePackage()), audit, subscription.UserId, RoleNames.Member);

        var result = await service.CancelAsync(subscription.Id);

        Assert.Equal(SubscriptionPaymentStatuses.Cancelled, result.PaymentStatus);
        Assert.Single(audit.Items);
    }

    [Fact]
    public async Task CancelAsync_PendingSubscriptionAlsoCancelsPendingInvoicesAndAuditsTogether()
    {
        using var db = new SmartGym.Infrastructure.Persistence.SmartGymDbContext(
            new Microsoft.EntityFrameworkCore.DbContextOptionsBuilder<SmartGym.Infrastructure.Persistence.SmartGymDbContext>()
                .UseInMemoryDatabase($"subscription-cancel-{Guid.NewGuid()}")
                .Options);
        var userId = Guid.NewGuid();
        var subscription = CreateSubscription(SubscriptionPaymentStatuses.Pending, userId);
        var pendingInvoice = new Invoice(Guid.NewGuid(), userId, subscription.Id, 250_000m, DateTime.UtcNow);
        var completedInvoice = new Invoice(Guid.NewGuid(), userId, subscription.Id, 250_000m, DateTime.UtcNow);
        completedInvoice.MarkCompleted("cash", null, DateTime.UtcNow, null);
        db.Subscriptions.Add(subscription);
        db.Invoices.AddRange(pendingInvoice, completedInvoice);
        await db.SaveChangesAsync();

        var actor = new FakeCurrentUserService(userId, RoleNames.Member);
        var service = new SubscriptionService(
            new SmartGym.Infrastructure.Memberships.SubscriptionRepository(db),
            new FakePackageRepository(),
            new FakeUserRepository(new User { Id = userId, Status = true }),
            new SmartGym.Infrastructure.Memberships.AuditLogRepository(db),
            actor);

        await service.CancelAsync(subscription.Id);
        await service.CancelAsync(subscription.Id);

        Assert.Equal(SubscriptionPaymentStatuses.Cancelled, subscription.PaymentStatus);
        Assert.Equal(InvoiceStatuses.Cancelled, pendingInvoice.Status);
        Assert.Equal("Tự động hủy do hủy đăng ký gói tập", pendingInvoice.Note);
        Assert.Equal(InvoiceStatuses.Completed, completedInvoice.Status);
        Assert.Equal(1, await db.AuditLogs.CountAsync(x => x.Action == "subscription.cancelled"));
        Assert.Equal(1, await db.AuditLogs.CountAsync(x => x.Action == "invoice.cancelled" && x.EntityId == pendingInvoice.Id));
        Assert.Equal(0, await db.AuditLogs.CountAsync(x => x.EntityId == completedInvoice.Id));
    }

    private static void AssertAuditState(AuditLog log, string oldStatus, string newStatus, DateTime endDate)
    {
        using var oldValue = System.Text.Json.JsonDocument.Parse(log.OldValue!);
        using var newValue = System.Text.Json.JsonDocument.Parse(log.NewValue!);
        Assert.Equal(oldStatus, oldValue.RootElement.GetProperty("paymentStatus").GetString());
        Assert.Equal(newStatus, newValue.RootElement.GetProperty("paymentStatus").GetString());
        Assert.Equal(endDate, oldValue.RootElement.GetProperty("endDate").GetDateTime());
        Assert.Equal(endDate, newValue.RootElement.GetProperty("endDate").GetDateTime());
    }

    private static Subscription CreateSubscription(string status, Guid userId)
    {
        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        return new()
        {
            UserId = userId,
            PackageId = "yoga",
            StartDate = today.AddDays(-5),
            EndDate = today.AddDays(25),
            PaymentStatus = status
        };
    }

    private static Package CreatePackage() => new()
    {
        Id = "yoga",
        Name = "Yoga",
        PackageType = "sport",
        MonthlyPrice = 250_000m,
        YearlyPrice = 2_500_000m,
        Status = true,
        Sports = [new PackageSport { PackageId = "yoga", SportId = Guid.NewGuid() }]
    };

    private static SubscriptionService CreateService(
        FakeSubscriptionRepository subscriptions,
        FakePackageRepository packages,
        FakeAuditWriter audit,
        Guid userId,
        string role,
        User? currentUserEntity = null) => new(
            subscriptions,
            packages,
            new FakeUserRepository(currentUserEntity ?? new User { Id = userId, Status = true }),
            audit,
            new FakeCurrentUserService(userId, role));

    private sealed class FakeCurrentUserService(Guid? userId, string role) : ICurrentUserService
    {
        public Guid? UserId { get; } = userId;
        public string? Email => null;
        public string? Role { get; } = role;
        public bool IsAuthenticated => UserId.HasValue;
    }

    private sealed class FakePackageRepository(params Package[] items) : IPackageRepository
    {
        private readonly Dictionary<string, Package> _items = items.ToDictionary(x => x.Id, StringComparer.Ordinal);
        public Task<IReadOnlyList<Package>> GetActiveAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<Package>>(_items.Values.Where(x => x.Status).ToArray());
        public Task<IReadOnlyList<Package>> GetAllAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<Package>>(_items.Values.ToArray());
        public Task<Package?> GetByIdAsync(string id, bool includeInactive = false, CancellationToken cancellationToken = default) => Task.FromResult(_items.TryGetValue(id, out var p) && (includeInactive || p.Status) ? p : null);
        public Task<bool> HasSubscriptionsAsync(string packageId, CancellationToken cancellationToken = default) => Task.FromResult(false);
        public Task AddAsync(Package package, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task DeleteAsync(Package package, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeSubscriptionRepository(params Subscription[] items) : ISubscriptionRepository
    {
        public List<Subscription> Items { get; } = [.. items];
        public List<AuditLog> UpgradeAuditLogs { get; } = [];
        public int SaveChangesCount { get; private set; }
        public Task<IReadOnlyList<Subscription>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<Subscription>>(Items.Where(x => x.UserId == userId).ToArray());
        public Task<Subscription?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));
        public Task AddAsync(Subscription subscription, CancellationToken cancellationToken = default) { Items.Add(subscription); return Task.CompletedTask; }
        public Task<bool> TryAddWithoutOverlappingMembershipAsync(Subscription subscription, DateTime startsAt, DateTime endsAt, Guid? excludedSubscriptionId = null, CancellationToken cancellationToken = default)
        {
            var overlaps = Items.Any(existing =>
                existing.UserId == subscription.UserId
                && existing.Id != excludedSubscriptionId
                && (existing.PaymentStatus == SubscriptionPaymentStatuses.Pending
                    || existing.PaymentStatus == SubscriptionPaymentStatuses.Completed
                    || existing.PaymentStatus == SubscriptionPaymentStatuses.Suspended)
                && existing.StartDate.Date <= endsAt.Date
                && existing.EndDate.Date >= startsAt.Date);
            if (overlaps) return Task.FromResult(false);
            Items.Add(subscription);
            return Task.FromResult(true);
        }
        public Task<bool> TryAddUpgradeWithoutPendingRequestAsync(Subscription subscription, AuditLog auditLog, CancellationToken cancellationToken = default)
        {
            var hasPendingUpgrade = Items.Any(existing =>
                existing.UserId == subscription.UserId
                && existing.ChangeType == SubscriptionChangeTypes.Upgrade
                && existing.PreviousSubscriptionId == subscription.PreviousSubscriptionId
                && existing.PaymentStatus == SubscriptionPaymentStatuses.Pending);
            var previousIsActive = Items.Any(existing =>
                existing.Id == subscription.PreviousSubscriptionId
                && existing.UserId == subscription.UserId
                && existing.PaymentStatus == SubscriptionPaymentStatuses.Completed
                && existing.StartDate.Date <= subscription.StartDate.Date
                && existing.EndDate.Date >= subscription.StartDate.Date);
            if (hasPendingUpgrade || !previousIsActive) return Task.FromResult(false);
            Items.Add(subscription);
            UpgradeAuditLogs.Add(auditLog);
            return Task.FromResult(true);
        }
        public Task<int> CancelPendingInvoicesAsync(Guid subscriptionId, Guid actorId, CancellationToken cancellationToken = default) => Task.FromResult(0);
        public Task SaveChangesAsync(CancellationToken cancellationToken = default) { SaveChangesCount++; return Task.CompletedTask; }
        public Task<int> ExpireOverdueAsync(DateTime utcDate, CancellationToken cancellationToken = default) => Task.FromResult(0);
    }

    private sealed class FakeAuditWriter : IAuditLogWriter
    {
        public List<AuditLog> Items { get; } = [];
        public void Add(AuditLog auditLog) => Items.Add(auditLog);
    }

    private sealed class FakeUserRepository(User user) : IUserRepository
    {
        public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
            Task.FromResult<User?>(id == user.Id ? user : null);
        public Task<IReadOnlyList<User>> GetDirectoryAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<User>>([user]);
        public Task<bool> EmailInUseAsync(string email, Guid exceptUserId, CancellationToken cancellationToken = default) =>
            Task.FromResult(false);
        public Task<bool> PhoneInUseAsync(string phoneNumber, Guid exceptUserId, CancellationToken cancellationToken = default) =>
            Task.FromResult(false);
        public Task<Role?> GetRoleByNameAsync(string roleName, CancellationToken cancellationToken = default) =>
            Task.FromResult<Role?>(null);
        public Task AddAsync(User user, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
    }
}
