using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Memberships;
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
        Assert.Equal(DateTime.UtcNow.Date.AddMonths(1), result.EndDate.Date);
        Assert.Single(repository.Items);
        Assert.Single(repository.Items[0].Sports);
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

        Assert.Equal(current.EndDate.Date, renewal.StartDate.Date);
        Assert.Equal(current.EndDate.Date.AddYears(1), renewal.EndDate.Date);
        Assert.Equal("pending", renewal.PaymentStatus);
        Assert.Equal(2, repository.Items.Count);
        Assert.Equal(originalEndDate, current.EndDate);
    }

    [Fact]
    public async Task CancelAsync_EndsSubscriptionAndWritesAudit()
    {
        var subscription = new Subscription
        {
            UserId = Guid.NewGuid(),
            PackageId = "yoga",
            StartDate = DateTime.UtcNow.Date.AddDays(-1),
            EndDate = DateTime.UtcNow.Date.AddMonths(1),
            AutoRenew = true,
            PaymentStatus = "completed"
        };
        var repository = new FakeSubscriptionRepository(subscription);
        var audit = new FakeAuditWriter();
        var service = CreateService(repository, new FakePackageRepository(), audit, subscription.UserId, RoleNames.Member);

        var result = await service.CancelAsync(subscription.Id);

        Assert.False(result.IsActive);
        Assert.False(subscription.AutoRenew);
        Assert.Equal("cancelled", result.PaymentStatus);
        using var oldValue = System.Text.Json.JsonDocument.Parse(audit.Items[0].OldValue!);
        using var newValue = System.Text.Json.JsonDocument.Parse(audit.Items[0].NewValue!);
        Assert.Equal("completed", oldValue.RootElement.GetProperty("paymentStatus").GetString());
        Assert.Equal("cancelled", newValue.RootElement.GetProperty("paymentStatus").GetString());
        Assert.Equal(DateTime.UtcNow.Date.AddDays(-1), subscription.EndDate.Date);
        Assert.Single(audit.Items);
        Assert.Equal(1, repository.SaveChangesCount);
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
        string role) => new(subscriptions, packages, audit, new FakeCurrentUserService(userId, role));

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
        public Task<Package?> GetByIdAsync(string id, bool includeInactive = false, CancellationToken cancellationToken = default) => Task.FromResult(_items.TryGetValue(id, out var p) && (includeInactive || p.Status) ? p : null);
        public Task<bool> HasSubscriptionsAsync(string packageId, CancellationToken cancellationToken = default) => Task.FromResult(false);
        public Task AddAsync(Package package, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task DeleteAsync(Package package, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeSubscriptionRepository(params Subscription[] items) : ISubscriptionRepository
    {
        public List<Subscription> Items { get; } = [.. items];
        public int SaveChangesCount { get; private set; }
        public Task<IReadOnlyList<Subscription>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<Subscription>>(Items.Where(x => x.UserId == userId).ToArray());
        public Task<Subscription?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));
        public Task AddAsync(Subscription subscription, CancellationToken cancellationToken = default) { Items.Add(subscription); return Task.CompletedTask; }
        public Task SaveChangesAsync(CancellationToken cancellationToken = default) { SaveChangesCount++; return Task.CompletedTask; }
        public Task<int> ExpireOverdueAsync(DateTime utcDate, CancellationToken cancellationToken = default) => Task.FromResult(0);
    }

    private sealed class FakeAuditWriter : IAuditLogWriter
    {
        public List<AuditLog> Items { get; } = [];
        public void Add(AuditLog auditLog) => Items.Add(auditLog);
    }
}
