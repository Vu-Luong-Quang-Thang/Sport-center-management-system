using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Memberships;
using SmartGym.Application.Users;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Payments;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Memberships;

public sealed class SubscriptionUpgradeAndQuantityTests
{
    [Theory]
    [InlineData(1, 0, 0, 500_000)]
    [InlineData(3, 5, 75_000, 1_425_000)]
    [InlineData(6, 10, 300_000, 2_700_000)]
    public async Task SubscribeAsync_AppliesMultiMonthQuantityDiscounts(
        int quantity,
        decimal expectedDiscountPct,
        decimal expectedDiscountAmount,
        decimal expectedNetAmount)
    {
        var package = CreatePackage("basic", "Gói Cơ Bản", 500_000m, 5_000_000m, tierRank: 1);
        var repository = new FakeSubscriptionRepository();
        var service = CreateService(repository, new FakePackageRepository(package), Guid.NewGuid(), RoleNames.Member);

        var result = await service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, "monthly", "cash", quantity));

        var saved = Assert.Single(repository.Items);
        Assert.Equal(quantity, result.Quantity);
        Assert.Equal(SubscriptionChangeTypes.New, result.ChangeType);
        Assert.Equal(0m, result.CreditApplied);
        Assert.Equal(expectedNetAmount, result.TotalAmount);
        Assert.Equal(expectedDiscountPct, saved.DiscountPct);
        Assert.Equal(expectedDiscountAmount, saved.DiscountAmount);
        Assert.Equal(quantity, saved.DurationMonths);
        Assert.Equal(CenterTime.ToLocal(DateTime.UtcNow).Date.AddMonths(quantity), result.EndDate.Date);
    }

    [Theory]
    [InlineData("monthly", 0)]
    [InlineData("monthly", 13)]
    [InlineData("yearly", 0)]
    [InlineData("yearly", 4)]
    public async Task SubscribeAsync_RejectsOutOfRangeQuantity(string billingPeriod, int quantity)
    {
        var package = CreatePackage("basic", "Gói Cơ Bản", 500_000m, 5_000_000m, tierRank: 1);
        var service = CreateService(new FakeSubscriptionRepository(), new FakePackageRepository(package), Guid.NewGuid(), RoleNames.Member);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, billingPeriod, "cash", quantity)));
    }

    [Fact]
    public async Task SubscribeAsync_StacksSamePackageStartingDayAfterActiveEndDate()
    {
        var userId = Guid.NewGuid();
        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        var package = CreatePackage("basic", "Gói Cơ Bản", 490_000m, 4_900_000m, tierRank: 1);
        var activeSub = new Subscription
        {
            UserId = userId,
            PackageId = package.Id,
            Package = package,
            BillingPeriod = "monthly",
            TotalAmount = 490_000m,
            PaymentStatus = SubscriptionPaymentStatuses.Completed,
            StartDate = today.AddDays(-10),
            EndDate = today.AddDays(20)
        };
        var repository = new FakeSubscriptionRepository(activeSub);
        var service = CreateService(repository, new FakePackageRepository(package), userId, RoleNames.Member);

        var stacked = await service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, "monthly", "bank_transfer", 3));

        Assert.Equal(activeSub.EndDate.Date.AddDays(1), stacked.StartDate.Date);
        Assert.Equal(activeSub.EndDate.Date.AddDays(1).AddMonths(3), stacked.EndDate.Date);
        Assert.Equal(3, stacked.Quantity);
        Assert.Equal(SubscriptionPaymentStatuses.Pending, stacked.PaymentStatus);
    }

    [Fact]
    public async Task SubscribeAsync_BlocksDuplicatePendingSubscriptionForSamePackage()
    {
        var userId = Guid.NewGuid();
        var package = CreatePackage("basic", "Gói Cơ Bản", 490_000m, 4_900_000m, tierRank: 1);
        var pendingSub = new Subscription
        {
            UserId = userId,
            PackageId = package.Id,
            Package = package,
            PaymentStatus = SubscriptionPaymentStatuses.Pending,
            StartDate = CenterTime.ToLocal(DateTime.UtcNow).Date,
            EndDate = CenterTime.ToLocal(DateTime.UtcNow).Date.AddMonths(1)
        };
        var repository = new FakeSubscriptionRepository(pendingSub);
        var service = CreateService(repository, new FakePackageRepository(package), userId, RoleNames.Member);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.SubscribeAsync(new SubscriptionWriteRequest(package.Id, "monthly", "cash", 1)));
    }

    [Fact]
    public async Task RenewAsync_SupportsQuantityAndSetsRenewChangeType()
    {
        var userId = Guid.NewGuid();
        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        var package = CreatePackage("basic", "Gói Cơ Bản", 500_000m, 5_000_000m, tierRank: 1);
        var current = new Subscription
        {
            UserId = userId,
            PackageId = package.Id,
            Package = package,
            PaymentStatus = SubscriptionPaymentStatuses.Completed,
            StartDate = today.AddDays(-10),
            EndDate = today.AddDays(20)
        };
        var repository = new FakeSubscriptionRepository(current);
        var service = CreateService(repository, new FakePackageRepository(package), userId, RoleNames.Member);

        var renewed = await service.RenewAsync(current.Id, new SubscriptionRenewalRequest("monthly", "cash", 6));

        Assert.Equal(6, renewed.Quantity);
        Assert.Equal(SubscriptionChangeTypes.Renew, renewed.ChangeType);
        Assert.Equal(2_700_000m, renewed.TotalAmount);
        Assert.Equal(current.EndDate.Date, renewed.StartDate.Date);
        Assert.Equal(current.EndDate.Date.AddMonths(6), renewed.EndDate.Date);
    }

    [Fact]
    public async Task PreviewAndUpgradeAsync_MatchesLecturerProrationExample()
    {
        // Lecturer example: 490,000đ 30-day package, 10 days used -> credit = 326,667đ,
        // upgrade to 890,000đ package -> amountDue = 563,333đ.
        var userId = Guid.NewGuid();
        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        var basic = CreatePackage("basic", "Gói Cơ Bản", 490_000m, 4_900_000m, tierRank: 1);
        var pro = CreatePackage("pro", "Gói Toàn Diện", 890_000m, 8_900_000m, tierRank: 2);
        var current = new Subscription
        {
            UserId = userId,
            PackageId = basic.Id,
            Package = basic,
            BillingPeriod = "monthly",
            TotalAmount = 490_000m,
            PaymentStatus = SubscriptionPaymentStatuses.Completed,
            StartDate = today.AddDays(-9),
            EndDate = today.AddDays(20)
        };
        var repository = new FakeSubscriptionRepository(current);
        var service = CreateService(repository, new FakePackageRepository(basic, pro), userId, RoleNames.Member);

        var preview = await service.PreviewUpgradeAsync(current.Id, new UpgradePreviewRequest(pro.Id, "monthly", 1));

        Assert.Equal(30, preview.TotalDays);
        Assert.Equal(10, preview.UsedDays);
        Assert.Equal(20, preview.RemainingDays);
        Assert.Equal(490_000m, preview.OriginalAmount);
        Assert.Equal(163_333m, preview.UsedValue);
        Assert.Equal(326_667m, preview.CreditApplied);
        Assert.Equal(890_000m, preview.TargetGrossAmount);
        Assert.Equal(0m, preview.TargetDiscountAmount);
        Assert.Equal(890_000m, preview.TargetNetAmount);
        Assert.Equal(563_333m, preview.AmountDue);
        Assert.Equal(today, preview.NewStartDate);
        Assert.Equal(today.AddMonths(1), preview.NewEndDate);

        var created = await service.UpgradeAsync(current.Id, new UpgradeSubscriptionRequest(pro.Id, "monthly", 1, "bank_transfer"));

        Assert.Equal(SubscriptionPaymentStatuses.Pending, created.PaymentStatus);
        Assert.Equal(SubscriptionChangeTypes.Upgrade, created.ChangeType);
        Assert.Equal(326_667m, created.CreditApplied);
        Assert.Equal(563_333m, created.TotalAmount);
        Assert.Equal(today, created.StartDate.Date);
        Assert.Equal(today.AddMonths(1), created.EndDate.Date);

        var savedUpgrade = repository.Items.Single(x => x.Id == created.Id);
        Assert.Equal(current.Id, savedUpgrade.PreviousSubscriptionId);
    }

    [Fact]
    public async Task PreviewUpgradeAsync_RejectsDowngradeAndSamePackage()
    {
        var userId = Guid.NewGuid();
        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        var basic = CreatePackage("basic", "Gói Cơ Bản", 200_000m, 2_000_000m, tierRank: 1);
        var pro = CreatePackage("pro", "Gói Toàn Diện", 890_000m, 8_900_000m, tierRank: 2);
        var current = new Subscription
        {
            UserId = userId,
            PackageId = pro.Id,
            Package = pro,
            BillingPeriod = "monthly",
            TotalAmount = 890_000m,
            PaymentStatus = SubscriptionPaymentStatuses.Completed,
            StartDate = today.AddDays(-2),
            EndDate = today.AddDays(27)
        };
        var repository = new FakeSubscriptionRepository(current);
        var service = CreateService(repository, new FakePackageRepository(basic, pro), userId, RoleNames.Member);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.PreviewUpgradeAsync(current.Id, new UpgradePreviewRequest(basic.Id, "monthly", 1)));

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.PreviewUpgradeAsync(current.Id, new UpgradePreviewRequest(pro.Id, "monthly", 1)));
    }

    [Fact]
    public async Task CollectAndActivateAsync_TransitionsPreviousSubscriptionToUpgraded()
    {
        using var db = new SmartGymDbContext(
            new DbContextOptionsBuilder<SmartGymDbContext>()
                .UseInMemoryDatabase($"upgrade-collect-{Guid.NewGuid()}")
                .Options);

        var userId = Guid.NewGuid();
        var collectorId = Guid.NewGuid();
        var utcNow = DateTime.UtcNow;
        var todayVn = CenterTime.ToLocal(utcNow).Date;

        var oldSub = new Subscription
        {
            UserId = userId,
            PackageId = "basic",
            BillingPeriod = "monthly",
            TotalAmount = 490_000m,
            PaymentStatus = SubscriptionPaymentStatuses.Completed,
            StartDate = todayVn.AddDays(-9),
            EndDate = todayVn.AddDays(20),
            AutoRenew = true
        };
        var upgradeSub = new Subscription
        {
            UserId = userId,
            PackageId = "pro",
            BillingPeriod = "monthly",
            DurationMonths = 1,
            Quantity = 1,
            ChangeType = SubscriptionChangeTypes.Upgrade,
            PreviousSubscriptionId = oldSub.Id,
            CreditApplied = 326_667m,
            TotalAmount = 563_333m,
            PaymentStatus = SubscriptionPaymentStatuses.Pending,
            StartDate = todayVn,
            EndDate = todayVn.AddMonths(1)
        };
        var invoice = new Invoice(Guid.NewGuid(), userId, upgradeSub.Id, 563_333m, utcNow);

        db.Subscriptions.AddRange(oldSub, upgradeSub);
        db.Invoices.Add(invoice);
        await db.SaveChangesAsync();

        var repo = new PaymentRepository(db);
        await repo.CollectAndActivateAsync(invoice.Id, "cash", collectorId, "Thu tiền nâng cấp", null, utcNow, CancellationToken.None);

        var updatedOld = await db.Subscriptions.SingleAsync(x => x.Id == oldSub.Id);
        var updatedNew = await db.Subscriptions.SingleAsync(x => x.Id == upgradeSub.Id);

        Assert.Equal(SubscriptionPaymentStatuses.Completed, updatedNew.PaymentStatus);
        Assert.Equal(SubscriptionPaymentStatuses.Upgraded, updatedOld.PaymentStatus);
        Assert.Equal(todayVn.AddDays(-1), updatedOld.EndDate.Date);
        Assert.False(updatedOld.AutoRenew);
    }

    private static Package CreatePackage(string id, string name, decimal monthlyPrice, decimal yearlyPrice, int tierRank) => new()
    {
        Id = id,
        Name = name,
        PackageType = "membership",
        MonthlyPrice = monthlyPrice,
        YearlyPrice = yearlyPrice,
        TierRank = tierRank,
        Status = true,
        Sports = [new PackageSport { PackageId = id, SportId = Guid.NewGuid() }]
    };

    private static SubscriptionService CreateService(
        FakeSubscriptionRepository subscriptions,
        FakePackageRepository packages,
        Guid userId,
        string role) => new(
            subscriptions,
            packages,
            new FakeUserRepository(new User { Id = userId, Status = true }),
            new FakeAuditWriter(),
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
        private readonly Dictionary<string, Package> _items = items.ToDictionary(x => x.Id, StringComparer.OrdinalIgnoreCase);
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
        public Task<IReadOnlyList<Subscription>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<Subscription>>(Items.Where(x => x.UserId == userId).ToArray());
        public Task<Subscription?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));
        public Task AddAsync(Subscription subscription, CancellationToken cancellationToken = default) { Items.Add(subscription); return Task.CompletedTask; }
        public Task<int> CancelPendingInvoicesAsync(Guid subscriptionId, Guid actorId, CancellationToken cancellationToken = default) => Task.FromResult(0);
        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task<int> ExpireOverdueAsync(DateTime utcDate, CancellationToken cancellationToken = default) => Task.FromResult(0);
    }

    private sealed class FakeAuditWriter : IAuditLogWriter
    {
        public void Add(AuditLog auditLog) { }
    }

    private sealed class FakeUserRepository(User user) : IUserRepository
    {
        public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult<User?>(id == user.Id ? user : null);
        public Task<IReadOnlyList<User>> GetDirectoryAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<User>>([user]);
        public Task<bool> EmailInUseAsync(string email, Guid exceptUserId, CancellationToken cancellationToken = default) => Task.FromResult(false);
        public Task<bool> PhoneInUseAsync(string phoneNumber, Guid exceptUserId, CancellationToken cancellationToken = default) => Task.FromResult(false);
        public Task<Role?> GetRoleByNameAsync(string roleName, CancellationToken cancellationToken = default) => Task.FromResult<Role?>(null);
        public Task AddAsync(User user, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
    }
}
