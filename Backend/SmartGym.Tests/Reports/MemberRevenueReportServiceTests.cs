using SmartGym.Application.Reports;
using SmartGym.Domain.Constants;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Tests.Reports;

public sealed class MemberRevenueReportServiceTests
{
    private static readonly FakeTimeProvider FixedClock = new(new DateTimeOffset(2026, 12, 8, 5, 0, 0, TimeSpan.Zero)); // 2026-12-08 12:00 UTC+7

    [Fact]
    public async Task GetRevenueReportAsync_AggregatesVietnamTimeBuckets_Growth_AndNonDoubleCountedMultiSportSplit()
    {
        var yogaId = Guid.NewGuid();
        var boxingId = Guid.NewGuid();
        var swimId = Guid.NewGuid();
        var member1 = Guid.NewGuid();
        var member2 = Guid.NewGuid();

        var repo = new FakeReportRepository
        {
            RevenueInvoices =
            [
                // Previous period (2026-12-01..2026-12-04): 2026-12-02 10:00 +07:00 => 2026-12-02 03:00 UTC
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), member1, Guid.NewGuid(), 500_000m, 0m,
                    InvoiceStatuses.Completed, PaymentMethods.Cash,
                    new DateTime(2026, 12, 2, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 2, 3, 0, 0, DateTimeKind.Utc),
                    "pkg-yoga", "Yoga Basic", "sport",
                    [new ReportSportRef(yogaId, "Yoga")]),

                // Current period (2026-12-05..2026-12-08):
                // Paid at 2026-12-05 18:30 UTC == 2026-12-06 01:30 UTC+7 -> must land in 2026-12-06 bucket!
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), member1, Guid.NewGuid(), 100m, 10m,
                    InvoiceStatuses.Completed, PaymentMethods.BankTransfer,
                    new DateTime(2026, 12, 5, 18, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 5, 18, 30, 0, DateTimeKind.Utc),
                    "pkg-multi", "Multi Sport 3", "multi_sport",
                    [
                        new ReportSportRef(yogaId, "Yoga"),
                        new ReportSportRef(boxingId, "Boxing"),
                        new ReportSportRef(swimId, "Boi loi")
                    ]),

                // Single-sport cash payment on 2026-12-07 09:00 +07:00 (02:00 UTC)
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), member2, Guid.NewGuid(), 900m, 50m,
                    InvoiceStatuses.Completed, PaymentMethods.Cash,
                    new DateTime(2026, 12, 7, 2, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 7, 2, 0, 0, DateTimeKind.Utc),
                    "pkg-yoga", "Yoga Basic", "sport",
                    [new ReportSportRef(yogaId, "Yoga")]),

                // Pending invoice in current period (must NOT inflate TotalRevenue)
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), member2, Guid.NewGuid(), 400m, 0m,
                    InvoiceStatuses.Pending, null,
                    new DateTime(2026, 12, 7, 4, 0, 0, DateTimeKind.Utc),
                    null,
                    "pkg-yoga", "Yoga Basic", "sport",
                    [new ReportSportRef(yogaId, "Yoga")]),

                // Cancelled invoice in current period
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), member2, Guid.NewGuid(), 300m, 0m,
                    InvoiceStatuses.Cancelled, null,
                    new DateTime(2026, 12, 8, 1, 0, 0, DateTimeKind.Utc),
                    null,
                    "pkg-yoga", "Yoga Basic", "sport",
                    [new ReportSportRef(yogaId, "Yoga")])
            ]
        };

        var service = new MemberRevenueReportService(repo, new MemberRevenueReportExporter(), FixedClock);

        var report = await service.GetRevenueReportAsync(new RevenueReportQuery(
            From: new DateOnly(2026, 12, 5),
            To: new DateOnly(2026, 12, 8),
            GroupBy: "day"));

        Assert.Equal(1_000m, report.Summary.TotalRevenue);
        Assert.Equal(500_000m, report.Summary.PreviousPeriodRevenue);
        Assert.Equal(-99.8m, report.Summary.RevenueGrowthPercent);
        Assert.Equal(2, report.Summary.CompletedInvoiceCount);
        Assert.Equal(500m, report.Summary.AverageInvoiceValue);
        Assert.Equal(400m, report.Summary.PendingRevenue);
        Assert.Equal(1, report.Summary.PendingInvoiceCount);
        Assert.Equal(1, report.Summary.CancelledOrFailedInvoiceCount);
        Assert.Equal(2, report.Summary.DistinctPayingMembers);
        Assert.Equal(60m, report.Summary.TotalDiscountGiven);

        // Verify UTC+7 bucketing: 2026-12-05 has 0, 2026-12-06 has 100, 2026-12-07 has 900, 2026-12-08 has 0
        Assert.Equal(4, report.Timeline.Count);
        Assert.Equal(0m, report.Timeline[0].Revenue);
        Assert.Equal(100m, report.Timeline[1].Revenue);
        Assert.Equal(900m, report.Timeline[2].Revenue);
        Assert.Equal(0m, report.Timeline[3].Revenue);

        // Multi-sport allocation sum must equal TotalRevenue exactly (no double-counting!)
        Assert.Equal(report.Summary.TotalRevenue, report.BySport.Sum(s => s.AllocatedRevenue));
        Assert.Equal(3, report.BySport.Count);

        var yogaBreakdown = report.BySport.Single(s => s.SportId == yogaId);
        Assert.Equal(933.33m, yogaBreakdown.AllocatedRevenue);
        Assert.Equal(1_000m, yogaBreakdown.GrossInvoiceRevenue);
        Assert.Equal(2, yogaBreakdown.InvoiceCount);

        // Payment method breakdown
        Assert.Equal(2, report.ByPaymentMethod.Count);
        Assert.Equal(PaymentMethods.Cash, report.ByPaymentMethod[0].PaymentMethod);
        Assert.Equal(900m, report.ByPaymentMethod[0].Revenue);
        Assert.Equal(90.0m, report.ByPaymentMethod[0].SharePercent);
    }

    [Fact]
    public async Task GetRevenueReportAsync_AppliesPaymentMethodPackageAndSportFilters()
    {
        var yogaId = Guid.NewGuid();
        var boxingId = Guid.NewGuid();
        var repo = new FakeReportRepository
        {
            RevenueInvoices =
            [
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 1_200_000m, 0m,
                    InvoiceStatuses.Completed, PaymentMethods.Cash,
                    new DateTime(2026, 12, 6, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 6, 3, 0, 0, DateTimeKind.Utc),
                    "pkg-yoga", "Yoga Pro", "sport",
                    [new ReportSportRef(yogaId, "Yoga")]),
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 2_500_000m, 0m,
                    InvoiceStatuses.Completed, PaymentMethods.BankTransfer,
                    new DateTime(2026, 12, 7, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 7, 3, 0, 0, DateTimeKind.Utc),
                    "pkg-boxing", "Boxing VIP", "sport",
                    [new ReportSportRef(boxingId, "Boxing")])
            ]
        };

        var service = new MemberRevenueReportService(repo, new MemberRevenueReportExporter(), FixedClock);

        var filtered = await service.GetRevenueReportAsync(new RevenueReportQuery(
            From: new DateOnly(2026, 12, 1),
            To: new DateOnly(2026, 12, 8),
            PaymentMethod: "bank_transfer",
            PackageId: "pkg-boxing",
            SportId: boxingId));

        Assert.Equal(2_500_000m, filtered.Summary.TotalRevenue);
        Assert.Equal(1, filtered.Summary.CompletedInvoiceCount);
        Assert.Single(filtered.ByPackage);
        Assert.Equal("pkg-boxing", filtered.ByPackage[0].PackageId);
    }

    [Fact]
    public async Task GetRevenueReportAsync_ClassifiesAndFiltersVnPayInvoicesViaGatewayTransactionReference()
    {
        var yogaId = Guid.NewGuid();
        var repo = new FakeReportRepository
        {
            RevenueInvoices =
            [
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 890_000m, 0m,
                    InvoiceStatuses.Completed, PaymentMethods.Cash,
                    new DateTime(2026, 12, 6, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 6, 3, 0, 0, DateTimeKind.Utc),
                    "pkg-yoga", "Yoga Pro", "sport",
                    [new ReportSportRef(yogaId, "Yoga")]),
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 1_490_000m, 0m,
                    InvoiceStatuses.Completed, PaymentMethods.BankTransfer,
                    new DateTime(2026, 12, 7, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 7, 3, 0, 0, DateTimeKind.Utc),
                    "pkg-yoga", "Yoga Pro", "sport",
                    [new ReportSportRef(yogaId, "Yoga")]),
                // VNPay online payments persist payment_method = 'bank_transfer' with a non-empty GatewayTransactionReference
                new RevenueInvoiceRecord(
                    Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 490_000m, 0m,
                    InvoiceStatuses.Completed, PaymentMethods.BankTransfer,
                    new DateTime(2026, 12, 8, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 8, 3, 0, 0, DateTimeKind.Utc),
                    "pkg-yoga", "Yoga Pro", "sport",
                    [new ReportSportRef(yogaId, "Yoga")],
                    GatewayTransactionReference: "14900123")
            ]
        };

        var service = new MemberRevenueReportService(repo, new MemberRevenueReportExporter(), FixedClock);
        var from = new DateOnly(2026, 12, 1);
        var to = new DateOnly(2026, 12, 8);

        // Unfiltered breakdown separates cash, manual bank_transfer, and vnpay without overlap
        var all = await service.GetRevenueReportAsync(new RevenueReportQuery(From: from, To: to));
        Assert.Equal(2_870_000m, all.Summary.TotalRevenue);
        Assert.Equal(3, all.ByPaymentMethod.Count);

        var bankItem = Assert.Single(all.ByPaymentMethod, m => m.PaymentMethod == PaymentMethods.BankTransfer);
        Assert.Equal("Chuyển khoản", bankItem.DisplayName);
        Assert.Equal(1_490_000m, bankItem.Revenue);
        Assert.Equal(1, bankItem.InvoiceCount);

        var cashItem = Assert.Single(all.ByPaymentMethod, m => m.PaymentMethod == PaymentMethods.Cash);
        Assert.Equal("Tiền mặt", cashItem.DisplayName);
        Assert.Equal(890_000m, cashItem.Revenue);
        Assert.Equal(1, cashItem.InvoiceCount);

        var vnpayItem = Assert.Single(all.ByPaymentMethod, m => m.PaymentMethod == "vnpay");
        Assert.Equal("VNPay", vnpayItem.DisplayName);
        Assert.Equal(490_000m, vnpayItem.Revenue);
        Assert.Equal(1, vnpayItem.InvoiceCount);

        // Filtering by paymentMethod=vnpay matches VNPay invoices
        var vnpayOnly = await service.GetRevenueReportAsync(new RevenueReportQuery(From: from, To: to, PaymentMethod: "vnpay"));
        Assert.Equal("vnpay", vnpayOnly.Filters.PaymentMethod);
        Assert.Equal(490_000m, vnpayOnly.Summary.TotalRevenue);
        Assert.Equal(1, vnpayOnly.Summary.CompletedInvoiceCount);
        var singleVnPay = Assert.Single(vnpayOnly.ByPaymentMethod);
        Assert.Equal("vnpay", singleVnPay.PaymentMethod);
        Assert.Equal(100.0m, singleVnPay.SharePercent);

        // Filtering by paymentMethod=bank_transfer matches manual bank transfer only
        var bankOnly = await service.GetRevenueReportAsync(new RevenueReportQuery(From: from, To: to, PaymentMethod: "bank_transfer"));
        Assert.Equal(1_490_000m, bankOnly.Summary.TotalRevenue);
        Assert.Equal(1, bankOnly.Summary.CompletedInvoiceCount);
        var singleBank = Assert.Single(bankOnly.ByPaymentMethod);
        Assert.Equal(PaymentMethods.BankTransfer, singleBank.PaymentMethod);

        // Filtering by paymentMethod=cash matches cash only
        var cashOnly = await service.GetRevenueReportAsync(new RevenueReportQuery(From: from, To: to, PaymentMethod: "cash"));
        Assert.Equal(890_000m, cashOnly.Summary.TotalRevenue);
        Assert.Equal(1, cashOnly.Summary.CompletedInvoiceCount);

        // Unsupported gateways (e.g. sepay) are explicitly rejected instead of silently returning zero
        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.GetRevenueReportAsync(new RevenueReportQuery(From: from, To: to, PaymentMethod: "sepay")));
    }

    [Fact]
    public async Task GetMemberReportAsync_CalculatesGrowthActiveExpiringOverdueAndRenewalRate()
    {
        var m1 = Guid.NewGuid();
        var m2 = Guid.NewGuid();
        var m3 = Guid.NewGuid();
        var yogaId = Guid.NewGuid();

        var repo = new FakeReportRepository
        {
            Members =
            [
                // Registered before current period (2026-11-20)
                new MemberAccountRecord(m1, "Nguyen Van An", "HV001", "an@smartgym.com", "0901000001", true, new DateTime(2026, 11, 20, 3, 0, 0, DateTimeKind.Utc)),
                // Registered in previous period (2026-12-02)
                new MemberAccountRecord(m2, "Tran Thi Binh", "HV002", "binh@smartgym.com", "0901000002", true, new DateTime(2026, 12, 2, 3, 0, 0, DateTimeKind.Utc)),
                // Registered in current period (2026-12-06) - inactive account
                new MemberAccountRecord(m3, "Le Van Cuong", "HV003", "cuong@smartgym.com", "0901000003", false, new DateTime(2026, 12, 6, 3, 0, 0, DateTimeKind.Utc))
            ],
            Subscriptions =
            [
                // m1 old expired sub + renewed active sub ending in 3 days (2026-12-11) -> counts as renewed & expiring soon!
                new MemberSubscriptionRecord(
                    Guid.NewGuid(), m1, "Nguyen Van An", "HV001", "an@smartgym.com", "0901000001",
                    "pkg-yoga", "Yoga Pro", "sport", SubscriptionPaymentStatuses.Completed,
                    new DateTime(2026, 10, 1), new DateTime(2026, 11, 1), false,
                    new DateTime(2026, 10, 1, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 10, 1, 3, 5, 0, DateTimeKind.Utc),
                    [new ReportSportRef(yogaId, "Yoga")]),
                new MemberSubscriptionRecord(
                    Guid.NewGuid(), m1, "Nguyen Van An", "HV001", "an@smartgym.com", "0901000001",
                    "pkg-yoga", "Yoga Pro", "sport", SubscriptionPaymentStatuses.Completed,
                    new DateTime(2026, 11, 12), new DateTime(2026, 12, 11), true,
                    new DateTime(2026, 11, 12, 3, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 11, 12, 3, 5, 0, DateTimeKind.Utc),
                    [new ReportSportRef(yogaId, "Yoga")]),

                // m2 active sub ending far out (2027-01-20) -> active, NOT expiring within 7 days
                new MemberSubscriptionRecord(
                    Guid.NewGuid(), m2, "Tran Thi Binh", "HV002", "binh@smartgym.com", "0901000002",
                    "pkg-vip", "All Access VIP", "multi_sport", SubscriptionPaymentStatuses.Completed,
                    new DateTime(2026, 12, 5), new DateTime(2027, 1, 20), false,
                    new DateTime(2026, 12, 5, 4, 0, 0, DateTimeKind.Utc),
                    new DateTime(2026, 12, 5, 4, 10, 0, DateTimeKind.Utc),
                    [new ReportSportRef(yogaId, "Yoga")]),

                // m3 pending sub created in current period
                new MemberSubscriptionRecord(
                    Guid.NewGuid(), m3, "Le Van Cuong", "HV003", "cuong@smartgym.com", "0901000003",
                    "pkg-yoga", "Yoga Pro", "sport", SubscriptionPaymentStatuses.Pending,
                    new DateTime(2026, 12, 7), new DateTime(2027, 1, 7), false,
                    new DateTime(2026, 12, 7, 4, 0, 0, DateTimeKind.Utc),
                    null,
                    [new ReportSportRef(yogaId, "Yoga")])
            ]
        };

        var service = new MemberRevenueReportService(repo, new MemberRevenueReportExporter(), FixedClock);

        var report = await service.GetMemberReportAsync(new MemberReportQuery(
            From: new DateOnly(2026, 12, 5),
            To: new DateOnly(2026, 12, 8),
            GroupBy: "day",
            ExpiringWithinDays: 7));

        Assert.Equal(3, report.Summary.TotalMembers);
        Assert.Equal(2, report.Summary.ActiveAccountMembers);
        Assert.Equal(1, report.Summary.InactiveAccountMembers);
        Assert.Equal(1, report.Summary.NewMembersInPeriod);
        Assert.Equal(1, report.Summary.PreviousPeriodNewMembers);
        Assert.Equal(0m, report.Summary.NewMemberGrowthPercent);
        Assert.Equal(2, report.Summary.MembersWithActiveSubscription);
        Assert.Equal(2, report.Summary.ActiveSubscriptionsCount);
        Assert.Equal(1, report.Summary.ExpiringSoonCount);
        Assert.Equal(1, report.Summary.ExpiredSubscriptionsCount); // m1's overdue completed sub
        Assert.Equal(1, report.Summary.PendingSubscriptionsCount);
        Assert.Equal(2, report.Summary.NewSubscriptionsInPeriod);
        Assert.Equal(50.0m, report.Summary.RenewalRatePercent); // 1 of 2 paying members renewed

        // Cumulative timeline: before Dec 5 = 2 members, Dec 6 adds m3 -> cumulative reaches 3
        Assert.Equal(2, report.GrowthTimeline[0].CumulativeMembers);
        Assert.Equal(3, report.GrowthTimeline[1].CumulativeMembers);
        Assert.Equal(3, report.GrowthTimeline[3].CumulativeMembers);

        var expiring = Assert.Single(report.ExpiringSoonSubscriptions);
        Assert.Equal(m1, expiring.UserId);
        Assert.Equal(3, expiring.DaysRemaining);
        Assert.True(expiring.AutoRenew);
    }

    [Theory]
    [InlineData("2026-12-10", "2026-12-05", "day", null)] // from > to
    [InlineData("2024-01-01", "2026-12-08", "month", null)] // > 731 days
    [InlineData("2026-12-01", "2026-12-08", "quarter", null)] // invalid groupBy
    [InlineData("2026-12-01", "2026-12-08", "day", "crypto")] // invalid paymentMethod
    public async Task GetRevenueReportAsync_RejectsInvalidQueryParameters(
        string from,
        string to,
        string groupBy,
        string? paymentMethod)
    {
        var service = new MemberRevenueReportService(new FakeReportRepository(), new MemberRevenueReportExporter(), FixedClock);

        await Assert.ThrowsAsync<ArgumentException>(() => service.GetRevenueReportAsync(new RevenueReportQuery(
            From: DateOnly.Parse(from),
            To: DateOnly.Parse(to),
            GroupBy: groupBy,
            PaymentMethod: paymentMethod)));
    }

    [Fact]
    public async Task ExportEndpoints_RejectUnsupportedFormat()
    {
        var service = new MemberRevenueReportService(new FakeReportRepository(), new MemberRevenueReportExporter(), FixedClock);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.ExportRevenueReportAsync(new RevenueReportQuery(), "docx"));
        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.ExportMemberReportAsync(new MemberReportQuery(), "csv"));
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
