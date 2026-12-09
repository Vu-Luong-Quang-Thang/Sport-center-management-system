namespace SmartGym.Application.Reports;

public static class ClassReportExportFormats
{
    public const string Pdf = "pdf";
    public const string Xlsx = "xlsx";
    public const string ExcelAlias = "excel";
    public const string Csv = "csv";
}

public static class ClassLifecycleStatuses
{
    public const string Active = "active";
    public const string Pending = "pending";
    public const string Rejected = "rejected";
    public const string Cancelled = "cancelled";
}

public sealed record ClassReportQuery(
    string? From = null,
    string? To = null,
    Guid? SportId = null,
    Guid? FacilityId = null,
    string? Room = null,
    string? ApprovalStatus = null);

public sealed record ClassReportFileResult(
    byte[] Content,
    string ContentType,
    string FileName);

public sealed record ClassReportFilters(
    Guid? SportId,
    Guid? FacilityId,
    string? Room,
    string? ApprovalStatus);

public sealed record ClassGroupUtilization(
    Guid? Id,
    string Name,
    int ActiveClasses,
    int Capacity,
    int CurrentEnrolled,
    decimal OccupancyPercent);

public sealed record FacilityRoomUtilization(
    Guid? FacilityId,
    string FacilityName,
    string Room,
    int ActiveClasses,
    int PendingClasses,
    int CancelledClasses,
    int Capacity,
    int CurrentEnrolled,
    decimal OccupancyPercent);

public sealed record PeakHourOccupancyItem(
    int Hour,
    string TimeSlotLabel,
    int ActiveClasses,
    int Capacity,
    int CurrentEnrolled,
    decimal OccupancyPercent,
    bool IsPeak);

public sealed record ClassStatusBreakdownItem(
    string Status,
    string DisplayName,
    int Count,
    decimal SharePercent);

public sealed record ClassFillRateItem(
    Guid ClassId,
    string ClassName,
    Guid? SportId,
    string SportName,
    Guid? FacilityId,
    string FacilityName,
    string? Room,
    Guid? CoachId,
    string? CoachName,
    DateTimeOffset ScheduleTimeUtc,
    DateTime ScheduleTimeLocal,
    int DurationMinutes,
    string LifecycleStatus,
    string ApprovalStatus,
    bool Status,
    int Capacity,
    int CurrentEnrolled,
    int AvailableSpots,
    decimal FillRatePercent);

public sealed record ClassReportSummary(
    DateTime FromUtc,
    DateTime ToUtc,
    int TotalClasses,
    int ActiveClasses,
    int PendingClasses,
    int RejectedClasses,
    int CancelledClasses,
    int Capacity,
    int CurrentEnrolled,
    decimal OccupancyPercent,
    IReadOnlyList<ClassGroupUtilization> BySport,
    IReadOnlyList<ClassGroupUtilization> ByFacility)
{
    public DateOnly FromDate { get; init; }
    public DateOnly ToDate { get; init; }
    public DateTimeOffset GeneratedAtUtc { get; init; }
    public ClassReportFilters Filters { get; init; } = new(null, null, null, null);
    public decimal AverageClassFillRatePercent { get; init; }
    public decimal CancellationRatePercent { get; init; }
    public decimal ProposalRejectionRatePercent { get; init; }
    public int FullClassesCount { get; init; }
    public int EmptyClassesCount { get; init; }
    public PeakHourOccupancyItem? PeakHour { get; init; }
    public IReadOnlyList<FacilityRoomUtilization> ByFacilityRoom { get; init; } = [];
    public IReadOnlyList<PeakHourOccupancyItem> PeakHours { get; init; } = [];
    public IReadOnlyList<ClassStatusBreakdownItem> StatusBreakdown { get; init; } = [];
    public IReadOnlyList<ClassFillRateItem> ClassFillRates { get; init; } = [];
}

public sealed record ClassReportRecord(
    Guid ClassId,
    string ClassName,
    Guid? SportId,
    string SportName,
    Guid? FacilityId,
    string FacilityName,
    string? Room,
    Guid? CoachId,
    string? CoachName,
    DateTimeOffset ScheduleTimeUtc,
    int DurationMinutes,
    int Capacity,
    int CurrentEnrolled,
    bool Status,
    string ApprovalStatus);

public interface IClassReportReader
{
    Task<ClassReportSummary> GetAsync(
        DateTime fromUtc,
        DateTime toUtc,
        CancellationToken cancellationToken = default);
}

public interface IClassReportRepository
{
    Task<IReadOnlyList<ClassReportRecord>> GetClassesInRangeAsync(
        DateTime fromUtc,
        DateTime toUtc,
        CancellationToken cancellationToken = default);
}

public interface IClassReportExporter
{
    ClassReportFileResult Export(ClassReportSummary summary, string format);
}

public interface IClassReportService
{
    Task<ClassReportSummary> GetReportAsync(
        ClassReportQuery query,
        CancellationToken cancellationToken = default);

    Task<ClassReportFileResult> ExportReportAsync(
        ClassReportQuery query,
        string? format,
        CancellationToken cancellationToken = default);
}
