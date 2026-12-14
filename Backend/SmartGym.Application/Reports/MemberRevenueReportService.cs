using System.Globalization;
using SmartGym.Application.Common;
using SmartGym.Domain.Constants;

namespace SmartGym.Application.Reports;

public sealed class MemberRevenueReportService(
    IMemberRevenueReportRepository repository,
    IMemberRevenueReportExporter exporter,
    TimeProvider? timeProvider = null) : IMemberRevenueReportService
{
    private const int DefaultRangeDays = 30;
    private const int MaxRangeDays = 731;
    private const int DefaultExpiringWithinDays = 7;
    private const int MaxExpiringWithinDays = 90;
    private const int MaxExpiringListCount = 50;
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;

    public async Task<RevenueReportResponse> GetRevenueReportAsync(
        RevenueReportQuery query,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);

        var nowUtc = _timeProvider.GetUtcNow();
        var todayLocal = DateOnly.FromDateTime(CenterTime.ToLocal(nowUtc));
        var (fromDate, toDate, groupBy) = NormalizeRangeAndGroupBy(query.From, query.To, query.GroupBy, todayLocal);

        var normalizedMethod = NormalizeOptionalPaymentMethod(query.PaymentMethod);
        var normalizedPackageId = NormalizeOptionalText(query.PackageId);
        var sportId = query.SportId is { } sid && sid != Guid.Empty ? sid : (Guid?)null;
        if (query.SportId == Guid.Empty)
        {
            throw new ArgumentException("SportId không hợp lệ.");
        }

        var spanDays = toDate.DayNumber - fromDate.DayNumber + 1;
        var prevToDate = fromDate.AddDays(-1);
        var prevFromDate = prevToDate.AddDays(-(spanDays - 1));

        var prevStartUtc = ToVietnamStartOfDayUtc(prevFromDate);
        var periodStartUtc = ToVietnamStartOfDayUtc(fromDate);
        var periodEndExclusiveUtc = ToVietnamStartOfDayUtc(toDate.AddDays(1));

        var allRecords = await repository.GetRevenueInvoicesAsync(prevStartUtc, periodEndExclusiveUtc, cancellationToken);
        var filtered = allRecords
            .Where(inv => MatchesRevenueFilters(inv, normalizedMethod, normalizedPackageId, sportId))
            .ToArray();

        var completedCurrent = filtered
            .Where(inv => IsStatus(inv.Status, InvoiceStatuses.Completed))
            .Where(inv =>
            {
                var paidAt = EffectiveRevenueUtc(inv);
                return paidAt >= periodStartUtc && paidAt < periodEndExclusiveUtc;
            })
            .ToArray();

        var completedPrevious = filtered
            .Where(inv => IsStatus(inv.Status, InvoiceStatuses.Completed))
            .Where(inv =>
            {
                var paidAt = EffectiveRevenueUtc(inv);
                return paidAt >= prevStartUtc && paidAt < periodStartUtc;
            })
            .ToArray();

        var pendingCurrent = filtered
            .Where(inv => IsStatus(inv.Status, InvoiceStatuses.Pending))
            .Where(inv => inv.CreatedAtUtc >= periodStartUtc && inv.CreatedAtUtc < periodEndExclusiveUtc)
            .ToArray();

        var cancelledOrFailedCurrent = filtered
            .Where(inv => IsStatus(inv.Status, InvoiceStatuses.Cancelled) || IsStatus(inv.Status, InvoiceStatuses.Failed))
            .Where(inv => inv.CreatedAtUtc >= periodStartUtc && inv.CreatedAtUtc < periodEndExclusiveUtc)
            .ToArray();

        var totalRevenue = completedCurrent.Sum(x => x.TotalAmount);
        var previousRevenue = completedPrevious.Sum(x => x.TotalAmount);
        var completedCount = completedCurrent.Length;
        var averageValue = completedCount > 0 ? Math.Round(totalRevenue / completedCount, 2, MidpointRounding.AwayFromZero) : 0m;
        var pendingRevenue = pendingCurrent.Sum(x => x.TotalAmount);
        var distinctMembers = completedCurrent.Where(x => x.UserId.HasValue).Select(x => x.UserId!.Value).Distinct().Count();
        var totalDiscount = completedCurrent.Sum(x => x.DiscountAmount);

        var summary = new RevenueReportSummary(
            TotalRevenue: totalRevenue,
            PreviousPeriodRevenue: previousRevenue,
            RevenueGrowthPercent: ComputeGrowthPercent(totalRevenue, previousRevenue),
            CompletedInvoiceCount: completedCount,
            AverageInvoiceValue: averageValue,
            PendingRevenue: pendingRevenue,
            PendingInvoiceCount: pendingCurrent.Length,
            CancelledOrFailedInvoiceCount: cancelledOrFailedCurrent.Length,
            DistinctPayingMembers: distinctMembers,
            TotalDiscountGiven: totalDiscount);

        var buckets = BuildTimeBuckets(fromDate, toDate, groupBy);
        var revenueByBucket = completedCurrent
            .GroupBy(inv => ResolveBucketKey(DateOnly.FromDateTime(CenterTime.ToLocal(EffectiveRevenueUtc(inv))), groupBy))
            .ToDictionary(g => g.Key, g => (Revenue: g.Sum(x => x.TotalAmount), Count: g.Count()));

        var timeline = buckets
            .Select(bucket =>
            {
                revenueByBucket.TryGetValue(bucket.PeriodKey, out var agg);
                return new RevenueTimelinePoint(
                    bucket.PeriodKey,
                    bucket.Label,
                    bucket.PeriodStart,
                    bucket.PeriodEnd,
                    agg.Revenue,
                    agg.Count);
            })
            .ToArray();

        var byPaymentMethod = completedCurrent
            .GroupBy(ResolveEffectiveMethodKey)
            .Select(g =>
            {
                var amount = g.Sum(x => x.TotalAmount);
                return new RevenueByPaymentMethodItem(
                    PaymentMethod: g.Key,
                    DisplayName: FormatPaymentMethodDisplayName(g.Key),
                    Revenue: amount,
                    InvoiceCount: g.Count(),
                    SharePercent: ComputeSharePercent(amount, totalRevenue));
            })
            .OrderByDescending(x => x.Revenue)
            .ThenBy(x => x.PaymentMethod, StringComparer.Ordinal)
            .ToArray();

        var byPackage = completedCurrent
            .GroupBy(inv => new
            {
                PackageId = string.IsNullOrWhiteSpace(inv.PackageId) ? null : inv.PackageId,
                PackageName = string.IsNullOrWhiteSpace(inv.PackageName)
                    ? "Hóa đơn khác / Không gắn gói"
                    : inv.PackageName.Trim(),
                PackageType = string.IsNullOrWhiteSpace(inv.PackageType) ? "other" : inv.PackageType.Trim().ToLowerInvariant()
            })
            .Select(g =>
            {
                var amount = g.Sum(x => x.TotalAmount);
                var subCount = g.Where(x => x.SubscriptionId.HasValue).Select(x => x.SubscriptionId!.Value).Distinct().Count();
                return new RevenueByPackageItem(
                    PackageId: g.Key.PackageId,
                    PackageName: g.Key.PackageName,
                    PackageType: g.Key.PackageType,
                    Revenue: amount,
                    InvoiceCount: g.Count(),
                    SubscriptionCount: subCount,
                    SharePercent: ComputeSharePercent(amount, totalRevenue));
            })
            .OrderByDescending(x => x.Revenue)
            .ThenBy(x => x.PackageName, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        var bySport = BuildRevenueBySport(completedCurrent, totalRevenue);
        var byBillingCycle = BuildRevenueByBillingCycle(completedCurrent, totalRevenue);
        var planChanges = BuildRevenuePlanChanges(completedCurrent);

        return new RevenueReportResponse(
            FromDate: fromDate,
            ToDate: toDate,
            GroupBy: groupBy,
            GeneratedAtUtc: nowUtc,
            Filters: new RevenueReportFilters(normalizedMethod, normalizedPackageId, sportId),
            Summary: summary,
            Timeline: timeline,
            ByPaymentMethod: byPaymentMethod,
            ByPackage: byPackage,
            BySport: bySport,
            ByBillingCycle: byBillingCycle,
            PlanChanges: planChanges);
    }

    public async Task<MemberReportResponse> GetMemberReportAsync(
        MemberReportQuery query,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);

        var nowUtc = _timeProvider.GetUtcNow();
        var todayLocal = DateOnly.FromDateTime(CenterTime.ToLocal(nowUtc));
        var (fromDate, toDate, groupBy) = NormalizeRangeAndGroupBy(query.From, query.To, query.GroupBy, todayLocal);

        var expiringWithinDays = query.ExpiringWithinDays ?? DefaultExpiringWithinDays;
        if (expiringWithinDays < 1 || expiringWithinDays > MaxExpiringWithinDays)
        {
            throw new ArgumentException($"Số ngày cảnh báo sắp hết hạn phải nằm trong khoảng 1 đến {MaxExpiringWithinDays} ngày.");
        }

        var normalizedPackageId = NormalizeOptionalText(query.PackageId);
        var sportId = query.SportId is { } sid && sid != Guid.Empty ? sid : (Guid?)null;
        if (query.SportId == Guid.Empty)
        {
            throw new ArgumentException("SportId không hợp lệ.");
        }

        var spanDays = toDate.DayNumber - fromDate.DayNumber + 1;
        var prevToDate = fromDate.AddDays(-1);
        var prevFromDate = prevToDate.AddDays(-(spanDays - 1));

        var prevStartUtc = ToVietnamStartOfDayUtc(prevFromDate);
        var periodStartUtc = ToVietnamStartOfDayUtc(fromDate);
        var periodEndExclusiveUtc = ToVietnamStartOfDayUtc(toDate.AddDays(1));

        var members = await repository.GetMemberAccountsAsync(cancellationToken);
        var allSubscriptions = await repository.GetMemberSubscriptionsAsync(cancellationToken);

        var filteredSubscriptions = allSubscriptions
            .Where(sub => MatchesSubscriptionFilters(sub, normalizedPackageId, sportId))
            .ToArray();

        var totalMembers = members.Count;
        var activeAccountMembers = members.Count(m => m.IsActive);
        var inactiveAccountMembers = totalMembers - activeAccountMembers;

        var newMembersCurrent = members
            .Where(m => m.CreatedAtUtc >= periodStartUtc && m.CreatedAtUtc < periodEndExclusiveUtc)
            .ToArray();

        var newMembersPreviousCount = members
            .Count(m => m.CreatedAtUtc >= prevStartUtc && m.CreatedAtUtc < periodStartUtc);

        var expiringCutoff = todayLocal.AddDays(expiringWithinDays);

        var activeSubscriptions = new List<MemberSubscriptionRecord>();
        var expiredCount = 0;
        var pendingCount = 0;
        var suspendedCount = 0;
        var cancelledCount = 0;
        var upgradedCount = 0;
        var failedCount = 0;

        foreach (var sub in filteredSubscriptions)
        {
            var effectiveStatus = ResolveEffectiveSubscriptionStatus(sub, todayLocal);
            switch (effectiveStatus)
            {
                case "active":
                    activeSubscriptions.Add(sub);
                    break;
                case SubscriptionPaymentStatuses.Expired:
                    expiredCount++;
                    break;
                case SubscriptionPaymentStatuses.Pending:
                    pendingCount++;
                    break;
                case SubscriptionPaymentStatuses.Suspended:
                    suspendedCount++;
                    break;
                case SubscriptionPaymentStatuses.Cancelled:
                    cancelledCount++;
                    break;
                case SubscriptionPaymentStatuses.Upgraded:
                    upgradedCount++;
                    break;
                default:
                    failedCount++;
                    break;
            }
        }

        var expiringSoonList = activeSubscriptions
            .Where(sub => DateOnly.FromDateTime(sub.EndDate) <= expiringCutoff)
            .OrderBy(sub => sub.EndDate)
            .ThenBy(sub => sub.MemberName, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        var membersWithActiveSub = activeSubscriptions.Select(s => s.UserId).Distinct().Count();

        var subsCreatedInPeriod = filteredSubscriptions
            .Where(sub => sub.CreatedAtUtc >= periodStartUtc && sub.CreatedAtUtc < periodEndExclusiveUtc)
            .ToArray();

        var completedSubsByMember = filteredSubscriptions
            .Where(sub => IsStatus(sub.PaymentStatus, SubscriptionPaymentStatuses.Completed)
                || IsStatus(sub.PaymentStatus, SubscriptionPaymentStatuses.Expired))
            .GroupBy(sub => sub.UserId)
            .ToArray();

        var renewalRate = completedSubsByMember.Length > 0
            ? Math.Round(
                completedSubsByMember.Count(g => g.Count() >= 2) * 100m / completedSubsByMember.Length,
                1,
                MidpointRounding.AwayFromZero)
            : 0m;

        var summary = new MemberReportSummary(
            TotalMembers: totalMembers,
            ActiveAccountMembers: activeAccountMembers,
            InactiveAccountMembers: inactiveAccountMembers,
            NewMembersInPeriod: newMembersCurrent.Length,
            PreviousPeriodNewMembers: newMembersPreviousCount,
            NewMemberGrowthPercent: ComputeGrowthPercent(newMembersCurrent.Length, newMembersPreviousCount),
            MembersWithActiveSubscription: membersWithActiveSub,
            ActiveSubscriptionsCount: activeSubscriptions.Count,
            ExpiringSoonCount: expiringSoonList.Length,
            ExpiredSubscriptionsCount: expiredCount,
            PendingSubscriptionsCount: pendingCount,
            SuspendedSubscriptionsCount: suspendedCount,
            CancelledSubscriptionsCount: cancelledCount,
            NewSubscriptionsInPeriod: subsCreatedInPeriod.Length,
            RenewalRatePercent: renewalRate);

        // Growth timeline across [fromDate, toDate]
        var buckets = BuildTimeBuckets(fromDate, toDate, groupBy);
        var membersBeforePeriod = members.Count(m => m.CreatedAtUtc < periodStartUtc);

        var newMembersByBucket = newMembersCurrent
            .GroupBy(m => ResolveBucketKey(DateOnly.FromDateTime(CenterTime.ToLocal(m.CreatedAtUtc)), groupBy))
            .ToDictionary(g => g.Key, g => g.Count());

        var newSubsByBucket = subsCreatedInPeriod
            .GroupBy(s => ResolveBucketKey(DateOnly.FromDateTime(CenterTime.ToLocal(s.CreatedAtUtc)), groupBy))
            .ToDictionary(g => g.Key, g => g.Count());

        var completedSubsByBucket = filteredSubscriptions
            .Where(s => IsStatus(s.PaymentStatus, SubscriptionPaymentStatuses.Completed))
            .Where(s =>
            {
                var ts = s.PaidAtUtc ?? s.CreatedAtUtc;
                return ts >= periodStartUtc && ts < periodEndExclusiveUtc;
            })
            .GroupBy(s => ResolveBucketKey(DateOnly.FromDateTime(CenterTime.ToLocal(s.PaidAtUtc ?? s.CreatedAtUtc)), groupBy))
            .ToDictionary(g => g.Key, g => g.Count());

        var runningMembers = membersBeforePeriod;
        var growthTimeline = new List<MemberGrowthPoint>(buckets.Count);
        foreach (var bucket in buckets)
        {
            newMembersByBucket.TryGetValue(bucket.PeriodKey, out var newMem);
            newSubsByBucket.TryGetValue(bucket.PeriodKey, out var newSubs);
            completedSubsByBucket.TryGetValue(bucket.PeriodKey, out var completedSubs);
            runningMembers += newMem;

            growthTimeline.Add(new MemberGrowthPoint(
                bucket.PeriodKey,
                bucket.Label,
                bucket.PeriodStart,
                bucket.PeriodEnd,
                newMem,
                runningMembers,
                newSubs,
                completedSubs));
        }

        // Subscription status breakdown
        var totalSubCount = filteredSubscriptions.Length;
        var statusItems = new List<SubscriptionStatusBreakdownItem>
        {
            BuildStatusItem("active", "Đang hiệu lực", activeSubscriptions.Count, totalSubCount),
            BuildStatusItem(SubscriptionPaymentStatuses.Pending, "Chờ thanh toán", pendingCount, totalSubCount),
            BuildStatusItem(SubscriptionPaymentStatuses.Expired, "Đã hết hạn", expiredCount, totalSubCount),
            BuildStatusItem(SubscriptionPaymentStatuses.Suspended, "Tạm ngưng", suspendedCount, totalSubCount),
            BuildStatusItem(SubscriptionPaymentStatuses.Cancelled, "Đã hủy", cancelledCount, totalSubCount),
        };
        if (upgradedCount > 0)
        {
            statusItems.Add(BuildStatusItem(SubscriptionPaymentStatuses.Upgraded, "Đã nâng cấp", upgradedCount, totalSubCount));
        }
        if (failedCount > 0)
        {
            statusItems.Add(BuildStatusItem(SubscriptionPaymentStatuses.Failed, "Thanh toán lỗi", failedCount, totalSubCount));
        }

        // Package breakdown (combining active snapshot + period registrations)
        var packageGroups = filteredSubscriptions
            .GroupBy(s => new
            {
                PackageId = string.IsNullOrWhiteSpace(s.PackageId) ? null : s.PackageId,
                PackageName = string.IsNullOrWhiteSpace(s.PackageName) ? "Gói không xác định" : s.PackageName.Trim(),
                PackageType = string.IsNullOrWhiteSpace(s.PackageType) ? "other" : s.PackageType.Trim().ToLowerInvariant()
            })
            .Select(g =>
            {
                var activeInGroup = g.Where(s => ResolveEffectiveSubscriptionStatus(s, todayLocal) == "active").ToArray();
                var inPeriodCount = g.Count(s => s.CreatedAtUtc >= periodStartUtc && s.CreatedAtUtc < periodEndExclusiveUtc);
                return new MemberPackageBreakdownItem(
                    PackageId: g.Key.PackageId,
                    PackageName: g.Key.PackageName,
                    PackageType: g.Key.PackageType,
                    ActiveSubscriptions: activeInGroup.Length,
                    TotalSubscriptionsInPeriod: inPeriodCount,
                    ActiveMembers: activeInGroup.Select(s => s.UserId).Distinct().Count(),
                    SharePercent: ComputeSharePercent(activeInGroup.Length, activeSubscriptions.Count));
            })
            .Where(x => x.ActiveSubscriptions > 0 || x.TotalSubscriptionsInPeriod > 0)
            .OrderByDescending(x => x.ActiveSubscriptions)
            .ThenByDescending(x => x.TotalSubscriptionsInPeriod)
            .ThenBy(x => x.PackageName, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        var expiringDtos = expiringSoonList
            .Take(MaxExpiringListCount)
            .Select(sub =>
            {
                var endDate = DateOnly.FromDateTime(sub.EndDate);
                return new ExpiringSubscriptionItem(
                    SubscriptionId: sub.SubscriptionId,
                    UserId: sub.UserId,
                    MemberName: sub.MemberName,
                    MemberCode: sub.MemberCode,
                    Email: sub.Email,
                    PhoneNumber: sub.PhoneNumber,
                    PackageId: sub.PackageId,
                    PackageName: string.IsNullOrWhiteSpace(sub.PackageName) ? "Gói hội viên" : sub.PackageName.Trim(),
                    EndDate: endDate,
                    DaysRemaining: Math.Max(0, endDate.DayNumber - todayLocal.DayNumber),
                    AutoRenew: sub.AutoRenew);
            })
            .ToArray();

        var settledSubsInPeriod = filteredSubscriptions
            .Where(s =>
                IsStatus(s.PaymentStatus, SubscriptionPaymentStatuses.Completed)
                || IsStatus(s.PaymentStatus, SubscriptionPaymentStatuses.Expired)
                || IsStatus(s.PaymentStatus, SubscriptionPaymentStatuses.Upgraded))
            .Where(s =>
            {
                var ts = EnsureUtc(s.PaidAtUtc ?? s.CreatedAtUtc);
                return ts >= periodStartUtc && ts < periodEndExclusiveUtc;
            })
            .ToArray();

        var memberByBillingCycle = BuildMemberByBillingCycle(settledSubsInPeriod);
        var memberPlanChanges = BuildMemberPlanChanges(settledSubsInPeriod);

        return new MemberReportResponse(
            FromDate: fromDate,
            ToDate: toDate,
            GroupBy: groupBy,
            ExpiringWithinDays: expiringWithinDays,
            GeneratedAtUtc: nowUtc,
            Filters: new MemberReportFilters(normalizedPackageId, sportId),
            Summary: summary,
            GrowthTimeline: growthTimeline,
            SubscriptionStatusBreakdown: statusItems,
            ByPackage: packageGroups,
            ExpiringSoonSubscriptions: expiringDtos,
            ByBillingCycle: memberByBillingCycle,
            PlanChanges: memberPlanChanges);
    }

    public async Task<ReportFileResult> ExportRevenueReportAsync(
        RevenueReportQuery query,
        string? format,
        CancellationToken cancellationToken = default)
    {
        var normalizedFormat = NormalizeExportFormat(format);
        var report = await GetRevenueReportAsync(query, cancellationToken);
        return exporter.ExportRevenueReport(report, normalizedFormat);
    }

    public async Task<ReportFileResult> ExportMemberReportAsync(
        MemberReportQuery query,
        string? format,
        CancellationToken cancellationToken = default)
    {
        var normalizedFormat = NormalizeExportFormat(format);
        var report = await GetMemberReportAsync(query, cancellationToken);
        return exporter.ExportMemberReport(report, normalizedFormat);
    }

    // ── Helpers ──

    private static readonly (string Key, string DisplayName)[] BillingCycleBuckets =
    [
        ("monthly_1m", "Gói 1 tháng"),
        ("monthly_multi", "Gói nhiều tháng (2–12 tháng)"),
        ("yearly", "Gói năm (12 tháng)")
    ];

    private static string ClassifyBillingCycle(string? billingPeriod, int quantity, int? durationMonths)
    {
        if (string.Equals(billingPeriod?.Trim(), "yearly", StringComparison.OrdinalIgnoreCase))
        {
            return "yearly";
        }

        if (quantity > 1 || (durationMonths.HasValue && durationMonths.Value > 1))
        {
            return "monthly_multi";
        }

        return "monthly_1m";
    }

    private static string ResolveEffectiveChangeType(string? changeType, string? invoiceType = null)
    {
        var normalizedChange = SubscriptionChangeTypes.Normalize(changeType);
        if (normalizedChange is SubscriptionChangeTypes.Upgrade or SubscriptionChangeTypes.Renew or SubscriptionChangeTypes.Downgrade)
        {
            return normalizedChange;
        }

        var normalizedInvoice = InvoiceTypes.Normalize(invoiceType);
        return normalizedInvoice switch
        {
            InvoiceTypes.Upgrade => SubscriptionChangeTypes.Upgrade,
            InvoiceTypes.Renew => SubscriptionChangeTypes.Renew,
            InvoiceTypes.Downgrade => SubscriptionChangeTypes.Downgrade,
            _ => SubscriptionChangeTypes.New
        };
    }

    private static IReadOnlyList<BillingCycleBreakdownItem> BuildRevenueByBillingCycle(
        IReadOnlyList<RevenueInvoiceRecord> completedInvoices,
        decimal totalRevenue)
    {
        var grouped = completedInvoices
            .Where(inv => inv.SubscriptionId.HasValue || !string.IsNullOrWhiteSpace(inv.BillingPeriod))
            .GroupBy(inv => ClassifyBillingCycle(inv.BillingPeriod, inv.Quantity, inv.DurationMonths))
            .ToDictionary(g => g.Key, g => g.ToArray(), StringComparer.Ordinal);

        return BillingCycleBuckets
            .Select(bucket =>
            {
                grouped.TryGetValue(bucket.Key, out var items);
                items ??= [];
                var revenue = items.Sum(x => x.TotalAmount);
                var distinctSubs = items.Where(x => x.SubscriptionId.HasValue).Select(x => x.SubscriptionId!.Value).Distinct().Count();
                var unlinkedCount = items.Count(x => !x.SubscriptionId.HasValue);
                var subCount = distinctSubs + unlinkedCount;
                var distinctMembers = items.Where(x => x.UserId.HasValue).Select(x => x.UserId!.Value).Distinct().Count();
                return new BillingCycleBreakdownItem(
                    CycleKey: bucket.Key,
                    DisplayName: bucket.DisplayName,
                    SubscriptionCount: subCount,
                    DistinctMembers: distinctMembers,
                    Revenue: revenue,
                    SharePercent: ComputeSharePercent(revenue, totalRevenue));
            })
            .ToArray();
    }

    private static PlanChangesSummary BuildRevenuePlanChanges(IReadOnlyList<RevenueInvoiceRecord> completedInvoices)
    {
        var newCount = 0;
        var renewCount = 0;
        var upgradeCount = 0;
        var upgradeRevenue = 0m;

        foreach (var inv in completedInvoices)
        {
            switch (ResolveEffectiveChangeType(inv.ChangeType, inv.InvoiceType))
            {
                case SubscriptionChangeTypes.Upgrade:
                    upgradeCount++;
                    upgradeRevenue += inv.TotalAmount;
                    break;
                case SubscriptionChangeTypes.Renew:
                    renewCount++;
                    break;
                case SubscriptionChangeTypes.Downgrade:
                    break;
                default:
                    newCount++;
                    break;
            }
        }

        return new PlanChangesSummary(newCount, renewCount, upgradeCount, upgradeRevenue);
    }

    private static IReadOnlyList<BillingCycleBreakdownItem> BuildMemberByBillingCycle(
        IReadOnlyList<MemberSubscriptionRecord> settledSubs)
    {
        var totalSubs = settledSubs.Count;
        var grouped = settledSubs
            .GroupBy(s => ClassifyBillingCycle(s.BillingPeriod, s.Quantity, s.DurationMonths))
            .ToDictionary(g => g.Key, g => g.ToArray(), StringComparer.Ordinal);

        return BillingCycleBuckets
            .Select(bucket =>
            {
                grouped.TryGetValue(bucket.Key, out var items);
                items ??= [];
                var count = items.Length;
                var distinctMembers = items.Select(x => x.UserId).Distinct().Count();
                var revenue = items.Sum(x => x.TotalAmount);
                return new BillingCycleBreakdownItem(
                    CycleKey: bucket.Key,
                    DisplayName: bucket.DisplayName,
                    SubscriptionCount: count,
                    DistinctMembers: distinctMembers,
                    Revenue: revenue,
                    SharePercent: ComputeSharePercent(count, totalSubs));
            })
            .ToArray();
    }

    private static PlanChangesSummary BuildMemberPlanChanges(IReadOnlyList<MemberSubscriptionRecord> settledSubs)
    {
        var newCount = 0;
        var renewCount = 0;
        var upgradeCount = 0;
        var upgradeRevenue = 0m;

        foreach (var sub in settledSubs)
        {
            switch (ResolveEffectiveChangeType(sub.ChangeType))
            {
                case SubscriptionChangeTypes.Upgrade:
                    upgradeCount++;
                    upgradeRevenue += sub.TotalAmount;
                    break;
                case SubscriptionChangeTypes.Renew:
                    renewCount++;
                    break;
                case SubscriptionChangeTypes.Downgrade:
                    break;
                default:
                    newCount++;
                    break;
            }
        }

        return new PlanChangesSummary(newCount, renewCount, upgradeCount, upgradeRevenue);
    }

    private static IReadOnlyList<RevenueBySportItem> BuildRevenueBySport(
        IReadOnlyList<RevenueInvoiceRecord> completedInvoices,
        decimal totalRevenue)
    {
        var totals = new Dictionary<Guid, SportAccumulator>();

        foreach (var inv in completedInvoices)
        {
            var distinctSports = inv.Sports
                .Where(s => s.SportId != Guid.Empty)
                .GroupBy(s => s.SportId)
                .Select(g => g.First())
                .OrderBy(s => s.SportName, StringComparer.OrdinalIgnoreCase)
                .ThenBy(s => s.SportId)
                .ToArray();

            if (distinctSports.Length == 0)
            {
                AddToSport(totals, Guid.Empty, null, "Gói chung / Không gắn bộ môn", inv.TotalAmount, inv.TotalAmount);
                continue;
            }

            var shareBase = Math.Floor((inv.TotalAmount / distinctSports.Length) * 100m) / 100m;
            var remainder = inv.TotalAmount - (shareBase * distinctSports.Length);

            for (var i = 0; i < distinctSports.Length; i++)
            {
                var sport = distinctSports[i];
                var allocated = i == 0 ? shareBase + remainder : shareBase;
                AddToSport(totals, sport.SportId, sport.SportId, sport.SportName, allocated, inv.TotalAmount);
            }
        }

        return totals.Values
            .Select(acc => new RevenueBySportItem(
                SportId: acc.SportId,
                SportName: acc.SportName,
                AllocatedRevenue: acc.AllocatedRevenue,
                GrossInvoiceRevenue: acc.GrossInvoiceRevenue,
                InvoiceCount: acc.InvoiceCount,
                SharePercent: ComputeSharePercent(acc.AllocatedRevenue, totalRevenue)))
            .OrderByDescending(x => x.AllocatedRevenue)
            .ThenBy(x => x.SportName, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private static void AddToSport(
        Dictionary<Guid, SportAccumulator> map,
        Guid key,
        Guid? sportId,
        string sportName,
        decimal allocatedAmount,
        decimal grossAmount)
    {
        if (!map.TryGetValue(key, out var acc))
        {
            acc = new SportAccumulator(sportId, sportName);
            map[key] = acc;
        }

        acc.AllocatedRevenue += allocatedAmount;
        acc.GrossInvoiceRevenue += grossAmount;
        acc.InvoiceCount += 1;
    }

    private static bool MatchesRevenueFilters(
        RevenueInvoiceRecord inv,
        string? paymentMethod,
        string? packageId,
        Guid? sportId)
    {
        if (paymentMethod is not null && !string.Equals(ResolveEffectiveMethodKey(inv), paymentMethod, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        if (packageId is not null && !string.Equals(inv.PackageId, packageId, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        if (sportId is { } targetSport && !inv.Sports.Any(s => s.SportId == targetSport))
        {
            return false;
        }

        return true;
    }

    private static bool MatchesSubscriptionFilters(
        MemberSubscriptionRecord sub,
        string? packageId,
        Guid? sportId)
    {
        if (packageId is not null && !string.Equals(sub.PackageId, packageId, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        if (sportId is { } targetSport && !sub.Sports.Any(s => s.SportId == targetSport))
        {
            return false;
        }

        return true;
    }

    private static string ResolveEffectiveSubscriptionStatus(MemberSubscriptionRecord sub, DateOnly todayLocal)
    {
        if (IsStatus(sub.PaymentStatus, SubscriptionPaymentStatuses.Completed))
        {
            var endDate = DateOnly.FromDateTime(sub.EndDate);
            return endDate < todayLocal ? SubscriptionPaymentStatuses.Expired : "active";
        }

        if (IsStatus(sub.PaymentStatus, SubscriptionPaymentStatuses.Expired))
            return SubscriptionPaymentStatuses.Expired;
        if (IsStatus(sub.PaymentStatus, SubscriptionPaymentStatuses.Pending))
            return SubscriptionPaymentStatuses.Pending;
        if (IsStatus(sub.PaymentStatus, SubscriptionPaymentStatuses.Suspended))
            return SubscriptionPaymentStatuses.Suspended;
        if (IsStatus(sub.PaymentStatus, SubscriptionPaymentStatuses.Cancelled))
            return SubscriptionPaymentStatuses.Cancelled;
        if (IsStatus(sub.PaymentStatus, SubscriptionPaymentStatuses.Upgraded))
            return SubscriptionPaymentStatuses.Upgraded;

        return SubscriptionPaymentStatuses.Failed;
    }

    private static DateTime EffectiveRevenueUtc(RevenueInvoiceRecord inv) =>
        EnsureUtc(inv.PaidAtUtc ?? inv.CreatedAtUtc);

    private static DateTime EnsureUtc(DateTime value) =>
        value.Kind == DateTimeKind.Utc
            ? value
            : value.Kind == DateTimeKind.Local
                ? value.ToUniversalTime()
                : DateTime.SpecifyKind(value, DateTimeKind.Utc);

    private static DateTime ToVietnamStartOfDayUtc(DateOnly localDate) =>
        DateTime.SpecifyKind(localDate.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc) - VietnamOffset;

    private static (DateOnly FromDate, DateOnly ToDate, string GroupBy) NormalizeRangeAndGroupBy(
        DateOnly? from,
        DateOnly? to,
        string? rawGroupBy,
        DateOnly todayLocal)
    {
        var toDate = to ?? todayLocal;
        var fromDate = from ?? toDate.AddDays(-(DefaultRangeDays - 1));

        if (fromDate > toDate)
        {
            throw new ArgumentException("Ngày bắt đầu (from) không được lớn hơn ngày kết thúc (to).");
        }

        var spanDays = toDate.DayNumber - fromDate.DayNumber + 1;
        if (spanDays > MaxRangeDays)
        {
            throw new ArgumentException($"Khoảng thời gian báo cáo tối đa là {MaxRangeDays} ngày (2 năm).");
        }

        string groupBy;
        if (string.IsNullOrWhiteSpace(rawGroupBy))
        {
            groupBy = spanDays <= 31
                ? ReportGroupByOptions.Day
                : spanDays <= 120
                    ? ReportGroupByOptions.Week
                    : ReportGroupByOptions.Month;
        }
        else
        {
            groupBy = rawGroupBy.Trim().ToLowerInvariant();
            if (!ReportGroupByOptions.IsSupported(groupBy))
            {
                throw new ArgumentException("Tham số groupBy chỉ hỗ trợ 'day', 'week' hoặc 'month'.");
            }
        }

        return (fromDate, toDate, groupBy);
    }

    private static string NormalizeExportFormat(string? format)
    {
        if (string.IsNullOrWhiteSpace(format))
        {
            return ReportExportFormats.Pdf;
        }

        var normalized = format.Trim().ToLowerInvariant();
        return normalized switch
        {
            ReportExportFormats.Pdf => ReportExportFormats.Pdf,
            ReportExportFormats.Xlsx or ReportExportFormats.ExcelAlias => ReportExportFormats.Xlsx,
            _ => throw new ArgumentException("Định dạng xuất báo cáo chỉ hỗ trợ 'pdf' hoặc 'xlsx'.")
        };
    }

    private static string? NormalizeOptionalPaymentMethod(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        var normalized = value.Trim().ToLowerInvariant();
        return normalized is "cash" or "bank_transfer" or "vnpay" or "unspecified"
            ? normalized
            : throw new ArgumentException("Phương thức thanh toán lọc không hợp lệ (hỗ trợ: cash, bank_transfer, vnpay).");
    }

    private static string? NormalizeOptionalText(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string ResolveEffectiveMethodKey(RevenueInvoiceRecord inv)
    {
        var normalized = NormalizeMethodKey(inv.PaymentMethod);
        if (normalized == "vnpay")
        {
            return "vnpay";
        }

        // public.invoices constrains payment_method to ('cash', 'bank_transfer');
        // VNPay is currently the only active online gateway and persists payment_method = 'bank_transfer'
        // with a non-empty gateway_transaction_reference (introduce an explicit payment_provider column if more gateways are added).
        if ((normalized == PaymentMethods.BankTransfer || normalized == "unspecified")
            && !string.IsNullOrWhiteSpace(inv.GatewayTransactionReference))
        {
            return "vnpay";
        }

        return normalized;
    }

    private static string NormalizeMethodKey(string? paymentMethod) =>
        string.IsNullOrWhiteSpace(paymentMethod) ? "unspecified" : paymentMethod.Trim().ToLowerInvariant();

    private static string FormatPaymentMethodDisplayName(string methodKey) => methodKey switch
    {
        PaymentMethods.Cash => "Tiền mặt",
        PaymentMethods.BankTransfer => "Chuyển khoản",
        "vnpay" => "VNPay",
        _ => "Khác / Chưa xác định"
    };

    private static bool IsStatus(string? actual, string expected) =>
        string.Equals(actual?.Trim(), expected, StringComparison.OrdinalIgnoreCase);

    private static decimal? ComputeGrowthPercent(decimal current, decimal previous)
    {
        if (previous == 0m)
        {
            return current == 0m ? 0m : null;
        }

        return Math.Round(((current - previous) / previous) * 100m, 1, MidpointRounding.AwayFromZero);
    }

    private static decimal ComputeSharePercent(decimal part, decimal whole)
    {
        if (whole <= 0m)
            return 0m;

        return Math.Round((part * 100m) / whole, 1, MidpointRounding.AwayFromZero);
    }

    private static SubscriptionStatusBreakdownItem BuildStatusItem(string status, string displayName, int count, int total) =>
        new(status, displayName, count, ComputeSharePercent(count, total));

    private static List<TimeBucket> BuildTimeBuckets(DateOnly fromDate, DateOnly toDate, string groupBy)
    {
        var buckets = new List<TimeBucket>();
        if (groupBy == ReportGroupByOptions.Day)
        {
            for (var d = fromDate; d <= toDate; d = d.AddDays(1))
            {
                buckets.Add(new TimeBucket(
                    d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    d.ToString("dd/MM", CultureInfo.InvariantCulture),
                    d,
                    d));
            }
            return buckets;
        }

        if (groupBy == ReportGroupByOptions.Week)
        {
            var cursor = StartOfIsoWeek(fromDate);
            while (cursor <= toDate)
            {
                var weekEnd = cursor.AddDays(6);
                var clampedStart = cursor < fromDate ? fromDate : cursor;
                var clampedEnd = weekEnd > toDate ? toDate : weekEnd;
                var key = ResolveBucketKey(cursor, ReportGroupByOptions.Week);
                var label = $"{clampedStart:dd/MM}–{clampedEnd:dd/MM}";
                buckets.Add(new TimeBucket(key, label, clampedStart, clampedEnd));
                cursor = cursor.AddDays(7);
            }
            return buckets;
        }

        // Month
        var monthCursor = new DateOnly(fromDate.Year, fromDate.Month, 1);
        while (monthCursor <= toDate)
        {
            var monthEnd = monthCursor.AddMonths(1).AddDays(-1);
            var clampedStart = monthCursor < fromDate ? fromDate : monthCursor;
            var clampedEnd = monthEnd > toDate ? toDate : monthEnd;
            var key = monthCursor.ToString("yyyy-MM", CultureInfo.InvariantCulture);
            var label = $"Thg {monthCursor.Month:00}/{monthCursor.Year}";
            buckets.Add(new TimeBucket(key, label, clampedStart, clampedEnd));
            monthCursor = monthCursor.AddMonths(1);
        }

        return buckets;
    }

    private static string ResolveBucketKey(DateOnly localDate, string groupBy) => groupBy switch
    {
        ReportGroupByOptions.Day => localDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        ReportGroupByOptions.Week => $"{ISOWeek.GetYear(localDate.ToDateTime(TimeOnly.MinValue))}-W{ISOWeek.GetWeekOfYear(localDate.ToDateTime(TimeOnly.MinValue)):00}",
        ReportGroupByOptions.Month => localDate.ToString("yyyy-MM", CultureInfo.InvariantCulture),
        _ => localDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
    };

    private static DateOnly StartOfIsoWeek(DateOnly date)
    {
        var diff = ((int)date.DayOfWeek - (int)DayOfWeek.Monday + 7) % 7;
        return date.AddDays(-diff);
    }

    private sealed record TimeBucket(string PeriodKey, string Label, DateOnly PeriodStart, DateOnly PeriodEnd);

    private sealed class SportAccumulator(Guid? sportId, string sportName)
    {
        public Guid? SportId { get; } = sportId;
        public string SportName { get; } = sportName;
        public decimal AllocatedRevenue { get; set; }
        public decimal GrossInvoiceRevenue { get; set; }
        public int InvoiceCount { get; set; }
    }
}
