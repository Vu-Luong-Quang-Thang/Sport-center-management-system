using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Memberships;
using SmartGym.Application.Payments;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Payments;
using SmartGym.Infrastructure.Persistence;
using SmartGym.Infrastructure.Memberships;
using SmartGym.Infrastructure.Users;

namespace SmartGym.Tests.Payments;

public sealed class PaymentServiceTests
{
    [Fact]
    public async Task Member_can_create_invoice_for_own_pending_subscription_but_cannot_collect_at_counter()
    {
        using var db = CreateDb();
        var memberId = Guid.NewGuid();
        var sub = SeedPendingSubscription(db, memberId, 890_000m);

        var service = new PaymentService(new PaymentRepository(db), new FakeCurrentUser(memberId, RoleNames.Member));

        var invoice = await service.CreateForSubscriptionAsync(sub.Id);
        Assert.Equal(InvoiceStatuses.Pending, invoice.Status);
        Assert.Equal(890_000m, invoice.TotalAmount);
        Assert.Equal(1, await db.InvoiceItems.CountAsync(x => x.InvoiceId == invoice.Id));
        Assert.Equal(1, await db.AuditLogs.CountAsync(x => x.Action == "invoice.created" && x.EntityId == invoice.Id));

        await Assert.ThrowsAsync<ForbiddenException>(() => service.CollectAsync(invoice.Id, PaymentMethods.Cash, null));
    }

    [Fact]
    public async Task Create_invoice_preserves_subscription_quantity_and_unit_price()
    {
        using var db = CreateDb();
        var memberId = Guid.NewGuid();
        var subscription = SeedPendingSubscription(db, memberId, 750_000m);
        subscription.Quantity = 3;
        subscription.DurationMonths = 3;
        await db.SaveChangesAsync();
        var service = new PaymentService(new PaymentRepository(db), new FakeCurrentUser(memberId, RoleNames.Member));

        var created = await service.CreateForSubscriptionAsync(subscription.Id);

        var invoice = await db.Invoices.SingleAsync(x => x.Id == created.Id);
        var line = await db.InvoiceItems.SingleAsync(x => x.InvoiceId == created.Id);
        Assert.Equal(InvoiceTypes.Membership, invoice.InvoiceType);
        Assert.Equal(3, line.Quantity);
        Assert.Equal(250_000m, line.UnitPrice);
        Assert.Equal(750_000m, line.Quantity * line.UnitPrice);
        Assert.Contains("× 3", line.Description);
    }

    [Fact]
    public async Task Receptionist_collect_activates_subscription_and_writes_audit_log()
    {
        using var db = CreateDb();
        var memberId = Guid.NewGuid();
        var receptionistId = Guid.NewGuid();
        var sub = SeedPendingSubscription(db, memberId, 1_490_000m, startDate: DateTime.UtcNow.Date.AddDays(-5));

        var service = new PaymentService(new PaymentRepository(db), new FakeCurrentUser(receptionistId, RoleNames.Receptionist));
        var invoice = await service.CreateForSubscriptionAsync(sub.Id);
        var collected = await service.CollectAsync(invoice.Id, PaymentMethods.Cash, "Thu tiền mặt tại quầy");

        Assert.Equal(InvoiceStatuses.Completed, collected.Status);
        Assert.Equal(receptionistId, collected.CollectedByUserId);

        var updatedSub = await db.Subscriptions.SingleAsync(x => x.Id == sub.Id);
        Assert.Equal(SubscriptionPaymentStatuses.Completed, updatedSub.PaymentStatus);
        Assert.NotNull(updatedSub.PaidAt);
        Assert.True(updatedSub.StartDate.Date >= DateTime.UtcNow.Date.AddDays(-1));
        Assert.Equal(1, await db.AuditLogs.CountAsync(x => x.Action == "invoice.collected" && x.EntityId == invoice.Id));
    }

    [Fact]
    public async Task UpgradeAsync_CreateInvoice_AndCollect_UseSameProrationAndKeepValidOldDates()
    {
        using var db = CreateDb();
        var memberId = Guid.NewGuid();
        var receptionistId = Guid.NewGuid();
        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        var oldSubscription = SeedPendingSubscription(db, memberId, 490_000m);
        var oldPackage = db.Packages.Single(x => x.Id == oldSubscription.PackageId);
        oldPackage.TierRank = 1;
        oldSubscription.PaymentStatus = SubscriptionPaymentStatuses.Completed;
        oldSubscription.AutoRenew = true;
        oldSubscription.StartDate = today;
        oldSubscription.EndDate = today.AddDays(29);
        var targetPackage = new Package
        {
            Id = "premium",
            Name = "Premium",
            MonthlyPrice = 890_000m,
            YearlyPrice = 8_900_000m,
            TierRank = 2
        };
        db.Packages.Add(targetPackage);
        await db.SaveChangesAsync();

        var member = new FakeCurrentUser(memberId, RoleNames.Member);
        var subscriptionService = new SubscriptionService(
            new SubscriptionRepository(db),
            new PackageRepository(db),
            new UserRepository(db, member),
            new AuditLogRepository(db),
            member);
        var upgraded = await subscriptionService.UpgradeAsync(
            oldSubscription.Id,
            new SubscriptionUpgradeRequest(targetPackage.Id, "monthly", PaymentMethods.BankTransfer));
        var upgrade = await db.Subscriptions.SingleAsync(x => x.Id == upgraded.Id);
        var credit = upgrade.CreditApplied;
        Assert.Equal(473_667m, credit);
        Assert.Equal(416_333m, upgrade.TotalAmount);

        var memberPaymentService = new PaymentService(new PaymentRepository(db), member);
        var created = await memberPaymentService.CreateForSubscriptionAsync(upgrade.Id);
        var upgradeInvoice = await db.Invoices.SingleAsync(x => x.Id == created.Id);
        var upgradeLine = await db.InvoiceItems.SingleAsync(x => x.InvoiceId == created.Id);
        Assert.Equal(InvoiceTypes.Upgrade, upgradeInvoice.InvoiceType);
        Assert.Equal(1, upgradeLine.Quantity);
        Assert.Equal(upgrade.TotalAmount, upgradeInvoice.TotalAmount);
        Assert.Contains($"giá trị còn lại {credit:N0}", upgradeLine.Description, StringComparison.OrdinalIgnoreCase);

        var service = new PaymentService(new PaymentRepository(db), new FakeCurrentUser(receptionistId, RoleNames.Receptionist));
        await service.CollectAsync(created.Id, PaymentMethods.Cash, "upgrade");

        Assert.Equal(SubscriptionPaymentStatuses.Upgraded, oldSubscription.PaymentStatus);
        Assert.False(oldSubscription.AutoRenew);
        Assert.True(oldSubscription.EndDate.Date >= oldSubscription.StartDate.Date);
        Assert.Equal(today, oldSubscription.EndDate.Date);
        Assert.Equal(SubscriptionPaymentStatuses.Completed, upgrade.PaymentStatus);
        Assert.Equal(1, await db.AuditLogs.CountAsync(x => x.Action == "subscription.upgraded" && x.EntityId == oldSubscription.Id));
    }

    [Fact]
    public async Task Collect_rejects_cancelled_subscription()
    {
        using var db = CreateDb();
        var memberId = Guid.NewGuid();
        var receptionistId = Guid.NewGuid();
        var sub = SeedPendingSubscription(db, memberId, 490_000m);

        var service = new PaymentService(new PaymentRepository(db), new FakeCurrentUser(receptionistId, RoleNames.Receptionist));
        var invoice = await service.CreateForSubscriptionAsync(sub.Id);

        sub.PaymentStatus = SubscriptionPaymentStatuses.Cancelled;
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<ConflictException>(() => service.CollectAsync(invoice.Id, PaymentMethods.Cash, null));
    }

    [Fact]
    public async Task Cancelling_invoice_is_idempotent_and_audits_only_the_first_change()
    {
        using var db = CreateDb();
        var memberId = Guid.NewGuid();
        var sub = SeedPendingSubscription(db, memberId, 250_000m);
        var service = new PaymentService(new PaymentRepository(db), new FakeCurrentUser(memberId, RoleNames.Member));
        var created = await service.CreateForSubscriptionAsync(sub.Id);

        var first = await service.CancelAsync(created.Id, "Hội viên đổi ý");
        var repeated = await service.CancelAsync(created.Id, "Gửi lại yêu cầu");

        Assert.Equal(InvoiceStatuses.Cancelled, first.Status);
        Assert.Equal(InvoiceStatuses.Cancelled, repeated.Status);
        Assert.Equal(1, await db.AuditLogs.CountAsync(x => x.Action == "invoice.cancelled" && x.EntityId == created.Id));
    }

    [Fact]
    public async Task ListAsync_same_vietnam_date_uses_next_midnight_as_exclusive_end()
    {
        using var db = CreateDb();
        var memberId = Guid.NewGuid();
        var subscription = SeedPendingSubscription(db, memberId, 250_000m);
        var included = new Invoice(Guid.NewGuid(), memberId, subscription.Id, 250_000m, new DateTime(2026, 12, 8, 17, 0, 0, DateTimeKind.Utc));
        var excludedAtNextVietnamDay = new Invoice(Guid.NewGuid(), memberId, subscription.Id, 250_000m, new DateTime(2026, 12, 9, 17, 0, 0, DateTimeKind.Utc));
        db.Invoices.AddRange(included, excludedAtNextVietnamDay);
        await db.SaveChangesAsync();

        var manager = new PaymentService(new PaymentRepository(db), new FakeCurrentUser(Guid.NewGuid(), RoleNames.CenterManager));
        var sameVietnamDate = new DateTime(2026, 12, 9);
        var result = await manager.ListAsync(new InvoiceListQuery(From: sameVietnamDate, To: sameVietnamDate));

        var invoice = Assert.Single(result.Items);
        Assert.Equal(included.Id, invoice.Id);
        Assert.Equal(1, result.TotalCount);
    }

    [Fact]
    public async Task Legacy_invoice_without_user_is_readable_by_manager_but_not_member()
    {
        using var db = CreateDb();
        var managerId = Guid.NewGuid();
        var invoice = new Invoice(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 10_000m, DateTime.UtcNow);
        db.Entry(invoice).Property(x => x.UserId).CurrentValue = null;
        db.Invoices.Add(invoice);
        await db.SaveChangesAsync();

        var memberService = new PaymentService(new PaymentRepository(db), new FakeCurrentUser(Guid.NewGuid(), RoleNames.Member));
        await Assert.ThrowsAsync<ForbiddenException>(() => memberService.GetAsync(invoice.Id));

        var managerService = new PaymentService(new PaymentRepository(db), new FakeCurrentUser(managerId, RoleNames.CenterManager));
        var result = await managerService.GetAsync(invoice.Id);
        Assert.NotNull(result);
        Assert.Null(result.UserId);
    }

    private static SmartGymDbContext CreateDb() =>
        new(new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"payment-tests-{Guid.NewGuid()}")
            .Options);

    private static Subscription SeedPendingSubscription(SmartGymDbContext db, Guid memberId, decimal amount, DateTime? startDate = null)
    {
        var role = new Role { Id = Guid.NewGuid(), Name = RoleNames.Member };
        var user = new User { Id = memberId, RoleId = role.Id, FullName = "Nguyễn Hội Viên", Email = $"{memberId:N}@test.local", MemberCode = "MEM-TEST" };
        var package = new Package { Id = $"pkg-{Guid.NewGuid():N}"[..16], Name = "Standard", MonthlyPrice = amount, YearlyPrice = amount * 10 };
        var start = (startDate ?? DateTime.UtcNow.Date).Date;
        var sub = new Subscription
        {
            Id = Guid.NewGuid(),
            UserId = memberId,
            PackageId = package.Id,
            BillingPeriod = "monthly",
            DurationMonths = 1,
            TotalAmount = amount,
            PaymentMethod = PaymentMethods.Cash,
            PaymentStatus = SubscriptionPaymentStatuses.Pending,
            StartDate = start,
            EndDate = start.AddMonths(1),
            CreatedAt = DateTime.UtcNow
        };

        db.Roles.Add(role);
        db.Users.Add(user);
        db.Packages.Add(package);
        db.Subscriptions.Add(sub);
        db.SaveChanges();
        return sub;
    }

    private sealed class FakeCurrentUser(Guid? userId, string? role) : ICurrentUserService
    {
        public Guid? UserId => userId;
        public string? Email => "test@smartgym.local";
        public string? Role => role;
        public bool IsAuthenticated => userId.HasValue;
    }
}

