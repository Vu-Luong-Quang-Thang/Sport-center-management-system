namespace SmartGym.Application.Reports;

public static class ReportGroupByOptions
{
    public const string Day = "day";
    public const string Week = "week";
    public const string Month = "month";

    public static bool IsSupported(string? value) =>
        value is Day or Week or Month;
}

public static class ReportExportFormats
{
    public const string Pdf = "pdf";
    public const string Xlsx = "xlsx";
    public const string ExcelAlias = "excel";
}

public sealed record RevenueReportQuery(
    DateOnly? From = null,
    DateOnly? To = null,
    string? GroupBy = null,
    string? PaymentMethod = null,
    string? PackageId = null,
    Guid? SportId = null);

public sealed record MemberReportQuery(
    DateOnly? From = null,
    DateOnly? To = null,
    string? GroupBy = null,
    int? ExpiringWithinDays = null,
    string? PackageId = null,
    Guid? SportId = null);

public sealed record ReportFileResult(
    byte[] Content,
    string ContentType,
    string FileName);

// ── Revenue Report DTOs ──

public sealed record BillingCycleBreakdownItem(
    string CycleKey,
    string DisplayName,
    int SubscriptionCount,
    int DistinctMembers,
    decimal Revenue,
    decimal SharePercent);

public sealed record PlanChangesSummary(
    int NewSubscriptionsCount,
    int RenewalsCount,
    int UpgradesCount,
    decimal UpgradeRevenue);

public sealed record RevenueReportResponse(
    DateOnly FromDate,
    DateOnly ToDate,
    string GroupBy,
    DateTimeOffset GeneratedAtUtc,
    RevenueReportFilters Filters,
    RevenueReportSummary Summary,
    IReadOnlyList<RevenueTimelinePoint> Timeline,
    IReadOnlyList<RevenueByPaymentMethodItem> ByPaymentMethod,
    IReadOnlyList<RevenueByPackageItem> ByPackage,
    IReadOnlyList<RevenueBySportItem> BySport,
    IReadOnlyList<BillingCycleBreakdownItem>? ByBillingCycle = null,
    PlanChangesSummary? PlanChanges = null);

public sealed record RevenueReportFilters(
    string? PaymentMethod,
    string? PackageId,
    Guid? SportId);

public sealed record RevenueReportSummary(
    decimal TotalRevenue,
    decimal PreviousPeriodRevenue,
    decimal? RevenueGrowthPercent,
    int CompletedInvoiceCount,
    decimal AverageInvoiceValue,
    decimal PendingRevenue,
    int PendingInvoiceCount,
    int CancelledOrFailedInvoiceCount,
    int DistinctPayingMembers,
    decimal TotalDiscountGiven);

public sealed record RevenueTimelinePoint(
    string PeriodKey,
    string Label,
    DateOnly PeriodStart,
    DateOnly PeriodEnd,
    decimal Revenue,
    int InvoiceCount);

public sealed record RevenueByPaymentMethodItem(
    string PaymentMethod,
    string DisplayName,
    decimal Revenue,
    int InvoiceCount,
    decimal SharePercent);

public sealed record RevenueByPackageItem(
    string? PackageId,
    string PackageName,
    string PackageType,
    decimal Revenue,
    int InvoiceCount,
    int SubscriptionCount,
    decimal SharePercent);

public sealed record RevenueBySportItem(
    Guid? SportId,
    string SportName,
    decimal AllocatedRevenue,
    decimal GrossInvoiceRevenue,
    int InvoiceCount,
    decimal SharePercent);

// ── Member Growth & Subscription Report DTOs ──

public sealed record MemberReportResponse(
    DateOnly FromDate,
    DateOnly ToDate,
    string GroupBy,
    int ExpiringWithinDays,
    DateTimeOffset GeneratedAtUtc,
    MemberReportFilters Filters,
    MemberReportSummary Summary,
    IReadOnlyList<MemberGrowthPoint> GrowthTimeline,
    IReadOnlyList<SubscriptionStatusBreakdownItem> SubscriptionStatusBreakdown,
    IReadOnlyList<MemberPackageBreakdownItem> ByPackage,
    IReadOnlyList<ExpiringSubscriptionItem> ExpiringSoonSubscriptions,
    IReadOnlyList<BillingCycleBreakdownItem>? ByBillingCycle = null,
    PlanChangesSummary? PlanChanges = null);

public sealed record MemberReportFilters(
    string? PackageId,
    Guid? SportId);

public sealed record MemberReportSummary(
    int TotalMembers,
    int ActiveAccountMembers,
    int InactiveAccountMembers,
    int NewMembersInPeriod,
    int PreviousPeriodNewMembers,
    decimal? NewMemberGrowthPercent,
    int MembersWithActiveSubscription,
    int ActiveSubscriptionsCount,
    int ExpiringSoonCount,
    int ExpiredSubscriptionsCount,
    int PendingSubscriptionsCount,
    int SuspendedSubscriptionsCount,
    int CancelledSubscriptionsCount,
    int NewSubscriptionsInPeriod,
    decimal RenewalRatePercent);

public sealed record MemberGrowthPoint(
    string PeriodKey,
    string Label,
    DateOnly PeriodStart,
    DateOnly PeriodEnd,
    int NewMembers,
    int CumulativeMembers,
    int NewSubscriptions,
    int CompletedSubscriptions);

public sealed record SubscriptionStatusBreakdownItem(
    string Status,
    string DisplayName,
    int Count,
    decimal SharePercent);

public sealed record MemberPackageBreakdownItem(
    string? PackageId,
    string PackageName,
    string PackageType,
    int ActiveSubscriptions,
    int TotalSubscriptionsInPeriod,
    int ActiveMembers,
    decimal SharePercent);

public sealed record ExpiringSubscriptionItem(
    Guid SubscriptionId,
    Guid UserId,
    string MemberName,
    string? MemberCode,
    string? Email,
    string? PhoneNumber,
    string? PackageId,
    string PackageName,
    DateOnly EndDate,
    int DaysRemaining,
    bool AutoRenew);

// ── Internal Read Snapshots (Repository -> Application Service) ──

public sealed record ReportSportRef(Guid SportId, string SportName);

public sealed record RevenueInvoiceRecord(
    Guid InvoiceId,
    Guid? UserId,
    Guid? SubscriptionId,
    decimal TotalAmount,
    decimal DiscountAmount,
    string Status,
    string? PaymentMethod,
    DateTime CreatedAtUtc,
    DateTime? PaidAtUtc,
    string? PackageId,
    string? PackageName,
    string? PackageType,
    IReadOnlyList<ReportSportRef> Sports,
    string? GatewayTransactionReference = null,
    string? BillingPeriod = null,
    int Quantity = 1,
    int? DurationMonths = null,
    string? ChangeType = null,
    decimal CreditApplied = 0m,
    string InvoiceType = "membership");

public sealed record MemberAccountRecord(
    Guid UserId,
    string FullName,
    string? MemberCode,
    string? Email,
    string? PhoneNumber,
    bool IsActive,
    DateTime CreatedAtUtc);

public sealed record MemberSubscriptionRecord(
    Guid SubscriptionId,
    Guid UserId,
    string MemberName,
    string? MemberCode,
    string? Email,
    string? PhoneNumber,
    string? PackageId,
    string? PackageName,
    string? PackageType,
    string PaymentStatus,
    DateTime StartDate,
    DateTime EndDate,
    bool AutoRenew,
    DateTime CreatedAtUtc,
    DateTime? PaidAtUtc,
    IReadOnlyList<ReportSportRef> Sports,
    string? BillingPeriod = null,
    int Quantity = 1,
    int? DurationMonths = null,
    string? ChangeType = null,
    decimal TotalAmount = 0m,
    decimal CreditApplied = 0m);

// ── Abstractions ──

public interface IMemberRevenueReportRepository
{
    Task<IReadOnlyList<RevenueInvoiceRecord>> GetRevenueInvoicesAsync(
        DateTime previousPeriodStartUtc,
        DateTime periodEndExclusiveUtc,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<MemberAccountRecord>> GetMemberAccountsAsync(
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<MemberSubscriptionRecord>> GetMemberSubscriptionsAsync(
        CancellationToken cancellationToken = default);
}

public interface IMemberRevenueReportExporter
{
    ReportFileResult ExportRevenueReport(RevenueReportResponse report, string format);
    ReportFileResult ExportMemberReport(MemberReportResponse report, string format);
}

public interface IMemberRevenueReportService
{
    Task<RevenueReportResponse> GetRevenueReportAsync(
        RevenueReportQuery query,
        CancellationToken cancellationToken = default);

    Task<MemberReportResponse> GetMemberReportAsync(
        MemberReportQuery query,
        CancellationToken cancellationToken = default);

    Task<ReportFileResult> ExportRevenueReportAsync(
        RevenueReportQuery query,
        string? format,
        CancellationToken cancellationToken = default);

    Task<ReportFileResult> ExportMemberReportAsync(
        MemberReportQuery query,
        string? format,
        CancellationToken cancellationToken = default);
}
