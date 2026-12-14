using SmartGym.Application.Reports;
using SmartGym.Domain.Constants;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Tests.Reports;

public sealed class BillingCycleAndUpgradeReportTests
{
    private static readonly FakeTimeProvider FixedClock = new(new DateTimeOffset(2026, 12, 10, 5, 0, 0, TimeSpan.Zero));

    [Fact]
    public async Task GetRevenueReportAsync_ComputesBillingCycleBreakdownAndPlanChanges()
    {
        var member1 = Guid.NewGuid();
        var member2 = Guid.NewGuid();
        var member3 = Guid.NewGuid();

        var repo = new FakeReportRepository
        {
            RevenueInvoices =
            [
                // 1-month new subscription
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), member1, Guid.NewGuid(), 500_000m, 0m,
                    InvoiceStatuses.Completed, PaymentMethods.Cash,
                    new DateTime(2026, 12, 2, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 2, 3, 0, 0, DateTimeKind.Utc),
                    "pkg-basic", "Gym Basic", "sport", [],
                    BillingPeriod: "monthly", Quantity: 1, DurationMonths: 1,
                    ChangeType: SubscriptionChangeTypes.New, CreditApplied: 0m,
                    InvoiceType: InvoiceTypes.Membership),

                // Multi-month (3 months) renewal
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), member2, Guid.NewGuid(), 1_500_000m, 0m,
                    InvoiceStatuses.Completed, PaymentMethods.BankTransfer,
                    new DateTime(2026, 12, 4, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 4, 3, 0, 0, DateTimeKind.Utc),
                    "pkg-pro", "Multi Pro", "multi_sport", [],
                    BillingPeriod: "monthly", Quantity: 3, DurationMonths: 3,
                    ChangeType: SubscriptionChangeTypes.Renew, CreditApplied: 0m,
                    InvoiceType: InvoiceTypes.Renew),

                // Yearly upgrade with credit applied
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), member3, Guid.NewGuid(), 4_000_000m, 0m,
                    InvoiceStatuses.Completed, PaymentMethods.BankTransfer,
                    new DateTime(2026, 12, 6, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 6, 3, 0, 0, DateTimeKind.Utc),
                    "pkg-vip", "All-Access VIP", "all_access", [],
                    GatewayTransactionReference: "VNP-UPG-01",
                    BillingPeriod: "yearly", Quantity: 1, DurationMonths: 12,
                    ChangeType: SubscriptionChangeTypes.Upgrade, CreditApplied: 500_000m,
                    InvoiceType: InvoiceTypes.Upgrade),

                // Pending upgrade invoice must NOT be counted
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), member1, Guid.NewGuid(), 3_000_000m, 0m,
                    InvoiceStatuses.Pending, null,
                    new DateTime(2026, 12, 7, 3, 0, 0, DateTimeKind.Utc),
                    null,
                    "pkg-vip", "All-Access VIP", "all_access", [],
                    BillingPeriod: "yearly", Quantity: 1, DurationMonths: 12,
                    ChangeType: SubscriptionChangeTypes.Upgrade, CreditApplied: 200_000m,
                    InvoiceType: InvoiceTypes.Upgrade)
            ]
        };

        var service = new MemberRevenueReportService(repo, new MemberRevenueReportExporter(), FixedClock);
        var report = await service.GetRevenueReportAsync(new RevenueReportQuery(
            From: new DateOnly(2026, 12, 1),
            To: new DateOnly(2026, 12, 10),
            GroupBy: "day"));

        Assert.NotNull(report.ByBillingCycle);
        Assert.Equal(3, report.ByBillingCycle.Count);

        var oneMonth = report.ByBillingCycle.Single(x => x.CycleKey == "monthly_1m");
        Assert.Equal(1, oneMonth.SubscriptionCount);
        Assert.Equal(1, oneMonth.DistinctMembers);
        Assert.Equal(500_000m, oneMonth.Revenue);

        var multiMonth = report.ByBillingCycle.Single(x => x.CycleKey == "monthly_multi");
        Assert.Equal(1, multiMonth.SubscriptionCount);
        Assert.Equal(1, multiMonth.DistinctMembers);
        Assert.Equal(1_500_000m, multiMonth.Revenue);
        Assert.Equal(25.0m, multiMonth.SharePercent);

        var yearly = report.ByBillingCycle.Single(x => x.CycleKey == "yearly");
        Assert.Equal(1, yearly.SubscriptionCount);
        Assert.Equal(1, yearly.DistinctMembers);
        Assert.Equal(4_000_000m, yearly.Revenue);

        Assert.NotNull(report.PlanChanges);
        Assert.Equal(1, report.PlanChanges.NewSubscriptionsCount);
        Assert.Equal(1, report.PlanChanges.RenewalsCount);
        Assert.Equal(1, report.PlanChanges.UpgradesCount);
        Assert.Equal(4_000_000m, report.PlanChanges.UpgradeRevenue);
    }

    [Fact]
    public async Task GetMemberReportAsync_ComputesBillingCycleBreakdownAndUpgradeSummary()
    {
        var member1 = Guid.NewGuid();
        var member2 = Guid.NewGuid();
        var member3 = Guid.NewGuid();

        var repo = new FakeReportRepository
        {
            Members =
            [
                new MemberAccountRecord(member1, "Nguyen Van A", "HV001", "a@test.com", "0900000001", true, new DateTime(2026, 11, 1, 0, 0, 0, DateTimeKind.Utc)),
                new MemberAccountRecord(member2, "Tran Thi B", "HV002", "b@test.com", "0900000002", true, new DateTime(2026, 12, 2, 0, 0, 0, DateTimeKind.Utc)),
                new MemberAccountRecord(member3, "Le Van C", "HV003", "c@test.com", "0900000003", true, new DateTime(2026, 12, 3, 0, 0, 0, DateTimeKind.Utc))
            ],
            Subscriptions =
            [
                // 1-month new (completed)
                new MemberSubscriptionRecord(
                    Guid.NewGuid(), member1, "Nguyen Van A", "HV001", "a@test.com", "0900000001",
                    "pkg-basic", "Gym Basic", "sport", SubscriptionPaymentStatuses.Completed,
                    new DateTime(2026, 12, 2), new DateTime(2027, 1, 2), false,
                    new DateTime(2026, 12, 2, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 2, 3, 5, 0, DateTimeKind.Utc), [],
                    BillingPeriod: "monthly", Quantity: 1, DurationMonths: 1,
                    ChangeType: SubscriptionChangeTypes.New, TotalAmount: 600_000m),

                // 6-month multi-month upgrade (completed)
                new MemberSubscriptionRecord(
                    Guid.NewGuid(), member2, "Tran Thi B", "HV002", "b@test.com", "0900000002",
                    "pkg-pro", "Multi Pro", "multi_sport", SubscriptionPaymentStatuses.Completed,
                    new DateTime(2026, 12, 4), new DateTime(2027, 6, 4), false,
                    new DateTime(2026, 12, 4, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 4, 3, 5, 0, DateTimeKind.Utc), [],
                    BillingPeriod: "monthly", Quantity: 6, DurationMonths: 6,
                    ChangeType: SubscriptionChangeTypes.Upgrade, TotalAmount: 3_200_000m, CreditApplied: 400_000m),

                // Yearly renewal (completed)
                new MemberSubscriptionRecord(
                    Guid.NewGuid(), member3, "Le Van C", "HV003", "c@test.com", "0900000003",
                    "pkg-vip", "VIP Yearly", "all_access", SubscriptionPaymentStatuses.Completed,
                    new DateTime(2026, 12, 5), new DateTime(2027, 12, 5), true,
                    new DateTime(2026, 12, 5, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 5, 3, 5, 0, DateTimeKind.Utc), [],
                    BillingPeriod: "yearly", Quantity: 1, DurationMonths: 12,
                    ChangeType: SubscriptionChangeTypes.Renew, TotalAmount: 9_600_000m),

                // Pending subscription must be excluded
                new MemberSubscriptionRecord(
                    Guid.NewGuid(), member1, "Nguyen Van A", "HV001", "a@test.com", "0900000001",
                    "pkg-vip", "VIP Yearly", "all_access", SubscriptionPaymentStatuses.Pending,
                    new DateTime(2026, 12, 6), new DateTime(2027, 12, 6), false,
                    new DateTime(2026, 12, 6, 3, 0, 0, DateTimeKind.Utc), null, [],
                    BillingPeriod: "yearly", Quantity: 1, DurationMonths: 12,
                    ChangeType: SubscriptionChangeTypes.Upgrade, TotalAmount: 9_000_000m)
            ]
        };

        var service = new MemberRevenueReportService(repo, new MemberRevenueReportExporter(), FixedClock);
        var report = await service.GetMemberReportAsync(new MemberReportQuery(
            From: new DateOnly(2026, 12, 1),
            To: new DateOnly(2026, 12, 10),
            GroupBy: "day"));

        Assert.NotNull(report.ByBillingCycle);
        Assert.Equal(3, report.ByBillingCycle.Count);

        Assert.Equal(1, report.ByBillingCycle.Single(x => x.CycleKey == "monthly_1m").SubscriptionCount);
        Assert.Equal(1, report.ByBillingCycle.Single(x => x.CycleKey == "monthly_multi").SubscriptionCount);
        Assert.Equal(1, report.ByBillingCycle.Single(x => x.CycleKey == "yearly").SubscriptionCount);

        Assert.NotNull(report.PlanChanges);
        Assert.Equal(1, report.PlanChanges.NewSubscriptionsCount);
        Assert.Equal(1, report.PlanChanges.RenewalsCount);
        Assert.Equal(1, report.PlanChanges.UpgradesCount);
        Assert.Equal(3_200_000m, report.PlanChanges.UpgradeRevenue);
    }

    [Fact]
    public async Task MemberReport_ClassifiesUpgradedSubscriptionSeparatelyFromFailed()
    {
        var member1 = Guid.NewGuid();
        var repo = new FakeReportRepository
        {
            Members =
            [
                new MemberAccountRecord(member1, "Nguyen Van A", "HV001", "a@test.com", "0900000001", true, new DateTime(2026, 11, 1, 0, 0, 0, DateTimeKind.Utc)),
            ],
            Subscriptions =
            [
                new MemberSubscriptionRecord(
                    Guid.NewGuid(), member1, "Nguyen Van A", "HV001", "a@test.com", "0900000001",
                    "pkg-basic", "Basic Monthly", "single_sport", SubscriptionPaymentStatuses.Upgraded,
                    new DateTime(2026, 12, 1), new DateTime(2026, 12, 4), false,
                    new DateTime(2026, 12, 1, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 1, 3, 5, 0, DateTimeKind.Utc), [],
                    BillingPeriod: "monthly", Quantity: 1, DurationMonths: 1,
                    ChangeType: SubscriptionChangeTypes.New, TotalAmount: 490_000m),
                new MemberSubscriptionRecord(
                    Guid.NewGuid(), member1, "Nguyen Van A", "HV001", "a@test.com", "0900000001",
                    "pkg-premium", "Premium All-Access", "all_access", SubscriptionPaymentStatuses.Completed,
                    new DateTime(2026, 12, 5), new DateTime(2027, 1, 5), false,
                    new DateTime(2026, 12, 5, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 5, 3, 5, 0, DateTimeKind.Utc), [],
                    BillingPeriod: "monthly", Quantity: 1, DurationMonths: 1,
                    ChangeType: SubscriptionChangeTypes.Upgrade, TotalAmount: 1_050_000m)
            ]
        };

        var service = new MemberRevenueReportService(repo, new MemberRevenueReportExporter(), FixedClock);
        var report = await service.GetMemberReportAsync(new MemberReportQuery(
            From: new DateOnly(2026, 12, 1),
            To: new DateOnly(2026, 12, 10),
            GroupBy: "day"));

        Assert.Contains(
            report.SubscriptionStatusBreakdown,
            s => s.Status == SubscriptionPaymentStatuses.Upgraded && s.DisplayName == "Đã nâng cấp" && s.Count == 1);
        Assert.DoesNotContain(
            report.SubscriptionStatusBreakdown,
            s => s.Status == SubscriptionPaymentStatuses.Failed);
    }

    private sealed class FakeReportRepository : IMemberRevenueReportRepository
    {
        public IReadOnlyList<RevenueInvoiceRecord> RevenueInvoices { get; init; } = [];
        public IReadOnlyList<MemberAccountRecord> Members { get; init; } = [];
        public IReadOnlyList<MemberSubscriptionRecord> Subscriptions { get; init; } = [];

        public Task<IReadOnlyList<RevenueInvoiceRecord>> GetRevenueInvoicesAsync(
            DateTime previousPeriodStartUtc,
            DateTime periodEndExclusiveUtc,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(RevenueInvoices);

        public Task<IReadOnlyList<MemberAccountRecord>> GetMemberAccountsAsync(
            CancellationToken cancellationToken = default) =>
            Task.FromResult(Members);

        public Task<IReadOnlyList<MemberSubscriptionRecord>> GetMemberSubscriptionsAsync(
            CancellationToken cancellationToken = default) =>
            Task.FromResult(Subscriptions);
    }

    private sealed class FakeTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}
