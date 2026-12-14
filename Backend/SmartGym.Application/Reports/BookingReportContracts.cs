namespace SmartGym.Application.Reports;

public sealed record ClassBookingReconciliationItem(
    Guid ClassId,
    string ClassName,
    DateTimeOffset ScheduleTimeUtc,
    Guid? RoomId,
    string? RoomName,
    int ClassCapacity,
    int? RoomMaxCapacity,
    int Capacity,
    int RecordedEnrolled,
    int OccupyingBookings,
    int WaitingBookings,
    int CancelledBookings,
    bool HasDiscrepancy);

public sealed record BookingReportSummary(
    DateTime FromUtc,
    DateTime ToUtc,
    int Total,
    int Pending,
    int Confirmed,
    int Waiting,
    int Cancelled,
    int Rejected,
    int ClassCancelled,
    int OccupyingSeats,
    decimal CancellationRatePercent,
    int DiscrepancyClassesCount,
    IReadOnlyList<ClassBookingReconciliationItem> Reconciliation);

public interface IBookingReportReader
{
    Task<BookingReportSummary> GetAsync(
        DateTime fromUtc,
        DateTime toUtc,
        CancellationToken cancellationToken = default);
}
