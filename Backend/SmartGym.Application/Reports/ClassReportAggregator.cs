using SmartGym.Application.Common;

namespace SmartGym.Application.Reports;

/// <summary>
/// Pure domain-safe utilization and lifecycle aggregation helpers shared across report reader and service.
/// Occupancy and fill rates aggregate strictly over approved active classes.
/// </summary>
public static class ClassReportAggregator
{
    private const string UnassignedRoomLabel = "Chưa gán phòng";

    public static ClassReportSummary BuildSummary(
        DateTime fromUtc,
        DateTime toUtc,
        DateOnly fromDate,
        DateOnly toDate,
        DateTimeOffset generatedAtUtc,
        ClassReportFilters filters,
        IReadOnlyList<ClassReportRecord> records)
    {
        ArgumentNullException.ThrowIfNull(filters);
        ArgumentNullException.ThrowIfNull(records);

        var classified = records
            .Select(r => (Record: r, Lifecycle: ClassifyLifecycleStatus(r.Status, r.ApprovalStatus)))
            .ToArray();

        var activeRows = classified
            .Where(x => x.Lifecycle == ClassLifecycleStatuses.Active)
            .Select(x => x.Record)
            .ToArray();

        var total = classified.Length;
        var activeCount = activeRows.Length;
        var pendingCount = classified.Count(x => x.Lifecycle == ClassLifecycleStatuses.Pending);
        var rejectedCount = classified.Count(x => x.Lifecycle == ClassLifecycleStatuses.Rejected);
        var cancelledCount = classified.Count(x => x.Lifecycle == ClassLifecycleStatuses.Cancelled);

        // Occupancy MUST only aggregate approved active classes (excluding pending proposals and cancelled/rejected classes).
        var capacity = activeRows.Sum(x => Math.Max(0, x.Capacity));
        var enrolled = activeRows.Sum(x => Math.Max(0, x.CurrentEnrolled));
        var occupancy = CalcPercent(enrolled, capacity);

        var averageClassFillRate = activeCount == 0
            ? 0m
            : decimal.Round(
                activeRows.Average(x => CalcPercent(Math.Max(0, x.CurrentEnrolled), Math.Max(0, x.Capacity))),
                2,
                MidpointRounding.AwayFromZero);

        var fullClassesCount = activeRows.Count(x => x.Capacity > 0 && x.CurrentEnrolled >= x.Capacity);
        var emptyClassesCount = activeRows.Count(x => x.CurrentEnrolled <= 0);
        var cancellationRate = CalcPercent(cancelledCount, total);
        var proposalRejectionRate = CalcPercent(rejectedCount, total);

        var bySport = BuildGroupUtilizations(
            activeRows,
            x => (x.SportId, x.SportName));

        var byFacility = BuildGroupUtilizations(
            activeRows,
            x => (x.FacilityId, x.FacilityName));

        var byFacilityRoom = BuildFacilityRoomUtilizations(classified);
        var (peakHours, peakHour) = BuildPeakHours(activeRows);
        var statusBreakdown = BuildStatusBreakdown(total, activeCount, pendingCount, rejectedCount, cancelledCount);
        var classFillRates = BuildClassFillRates(classified);

        return new ClassReportSummary(
            fromUtc,
            toUtc,
            total,
            activeCount,
            pendingCount,
            rejectedCount,
            cancelledCount,
            capacity,
            enrolled,
            occupancy,
            bySport,
            byFacility)
        {
            FromDate = fromDate,
            ToDate = toDate,
            GeneratedAtUtc = generatedAtUtc,
            Filters = filters,
            AverageClassFillRatePercent = averageClassFillRate,
            CancellationRatePercent = cancellationRate,
            ProposalRejectionRatePercent = proposalRejectionRate,
            FullClassesCount = fullClassesCount,
            EmptyClassesCount = emptyClassesCount,
            PeakHour = peakHour,
            ByFacilityRoom = byFacilityRoom,
            PeakHours = peakHours,
            StatusBreakdown = statusBreakdown,
            ClassFillRates = classFillRates
        };
    }

    public static decimal CalcPercent(int numerator, int denominator)
    {
        if (denominator <= 0 || numerator <= 0)
        {
            return 0m;
        }

        return decimal.Round(numerator * 100m / denominator, 2, MidpointRounding.AwayFromZero);
    }

    public static string ClassifyLifecycleStatus(bool status, string? approvalStatus)
    {
        var normalized = approvalStatus?.Trim();
        if (string.Equals(normalized, "rejected", StringComparison.OrdinalIgnoreCase))
        {
            return ClassLifecycleStatuses.Rejected;
        }

        if (status && string.Equals(normalized, "approved", StringComparison.OrdinalIgnoreCase))
        {
            return ClassLifecycleStatuses.Active;
        }

        if (status && string.Equals(normalized, "pending", StringComparison.OrdinalIgnoreCase))
        {
            return ClassLifecycleStatuses.Pending;
        }

        return ClassLifecycleStatuses.Cancelled;
    }

    private static IReadOnlyList<ClassGroupUtilization> BuildGroupUtilizations(
        IReadOnlyList<ClassReportRecord> activeRows,
        Func<ClassReportRecord, (Guid? Id, string Name)> keySelector)
    {
        return activeRows
            .GroupBy(keySelector)
            .Select(g =>
            {
                var cap = g.Sum(x => Math.Max(0, x.Capacity));
                var enr = g.Sum(x => Math.Max(0, x.CurrentEnrolled));
                return new ClassGroupUtilization(
                    g.Key.Id,
                    g.Key.Name,
                    g.Count(),
                    cap,
                    enr,
                    CalcPercent(enr, cap));
            })
            .OrderByDescending(x => x.ActiveClasses)
            .ThenByDescending(x => x.OccupancyPercent)
            .ThenBy(x => x.Name, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private static IReadOnlyList<FacilityRoomUtilization> BuildFacilityRoomUtilizations(
        IReadOnlyList<(ClassReportRecord Record, string Lifecycle)> classified)
    {
        return classified
            .GroupBy(x => new
            {
                x.Record.FacilityId,
                x.Record.FacilityName,
                RoomKey = NormalizeRoomDisplay(x.Record.Room).ToUpperInvariant()
            })
            .Select(g =>
            {
                var displayRoom = g
                    .Select(x => NormalizeRoomDisplay(x.Record.Room))
                    .FirstOrDefault(r => !string.Equals(r, UnassignedRoomLabel, StringComparison.Ordinal))
                    ?? UnassignedRoomLabel;

                var active = g.Where(x => x.Lifecycle == ClassLifecycleStatuses.Active).ToArray();
                var pendingCount = g.Count(x => x.Lifecycle == ClassLifecycleStatuses.Pending);
                var cancelledCount = g.Count(x => x.Lifecycle == ClassLifecycleStatuses.Cancelled);
                var cap = active.Sum(x => Math.Max(0, x.Record.Capacity));
                var enr = active.Sum(x => Math.Max(0, x.Record.CurrentEnrolled));

                return new FacilityRoomUtilization(
                    g.Key.FacilityId,
                    g.Key.FacilityName,
                    displayRoom,
                    active.Length,
                    pendingCount,
                    cancelledCount,
                    cap,
                    enr,
                    CalcPercent(enr, cap));
            })
            .OrderByDescending(x => x.OccupancyPercent)
            .ThenByDescending(x => x.ActiveClasses)
            .ThenBy(x => x.FacilityName, StringComparer.OrdinalIgnoreCase)
            .ThenBy(x => x.Room, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private static (IReadOnlyList<PeakHourOccupancyItem> PeakHours, PeakHourOccupancyItem? PeakHour) BuildPeakHours(
        IReadOnlyList<ClassReportRecord> activeRows)
    {
        if (activeRows.Count == 0)
        {
            return ([], null);
        }

        var buckets = activeRows
            .GroupBy(x => CenterTime.ToLocal(x.ScheduleTimeUtc).Hour)
            .Select(g =>
            {
                var cap = g.Sum(x => Math.Max(0, x.Capacity));
                var enr = g.Sum(x => Math.Max(0, x.CurrentEnrolled));
                var nextHour = (g.Key + 1) % 24;
                return new PeakHourOccupancyItem(
                    Hour: g.Key,
                    TimeSlotLabel: $"{g.Key:00}:00 - {nextHour:00}:00",
                    ActiveClasses: g.Count(),
                    Capacity: cap,
                    CurrentEnrolled: enr,
                    OccupancyPercent: CalcPercent(enr, cap),
                    IsPeak: false);
            })
            .ToArray();

        var top = buckets
            .OrderByDescending(x => x.OccupancyPercent)
            .ThenByDescending(x => x.CurrentEnrolled)
            .ThenByDescending(x => x.ActiveClasses)
            .ThenBy(x => x.Hour)
            .First();

        var peakHour = top with { IsPeak = true };
        var chronological = buckets
            .Select(x => x.Hour == top.Hour ? x with { IsPeak = true } : x)
            .OrderBy(x => x.Hour)
            .ToArray();

        return (chronological, peakHour);
    }

    private static IReadOnlyList<ClassStatusBreakdownItem> BuildStatusBreakdown(
        int total,
        int activeCount,
        int pendingCount,
        int rejectedCount,
        int cancelledCount) =>
    [
        new(ClassLifecycleStatuses.Active, "Đang hoạt động (Đã duyệt)", activeCount, CalcPercent(activeCount, total)),
        new(ClassLifecycleStatuses.Pending, "Đề xuất chờ duyệt", pendingCount, CalcPercent(pendingCount, total)),
        new(ClassLifecycleStatuses.Rejected, "Đề xuất bị từ chối", rejectedCount, CalcPercent(rejectedCount, total)),
        new(ClassLifecycleStatuses.Cancelled, "Đã hủy", cancelledCount, CalcPercent(cancelledCount, total))
    ];

    private static IReadOnlyList<ClassFillRateItem> BuildClassFillRates(
        IReadOnlyList<(ClassReportRecord Record, string Lifecycle)> classified)
    {
        return classified
            .Select(x =>
            {
                var r = x.Record;
                var isActive = x.Lifecycle == ClassLifecycleStatuses.Active;
                var safeCap = Math.Max(0, r.Capacity);
                var safeEnr = Math.Max(0, r.CurrentEnrolled);
                var fillRate = isActive ? CalcPercent(safeEnr, safeCap) : 0m;
                var available = isActive ? Math.Max(0, safeCap - safeEnr) : 0;

                return new ClassFillRateItem(
                    ClassId: r.ClassId,
                    ClassName: r.ClassName,
                    SportId: r.SportId,
                    SportName: r.SportName,
                    FacilityId: r.FacilityId,
                    FacilityName: r.FacilityName,
                    Room: string.IsNullOrWhiteSpace(r.Room) ? null : r.Room.Trim(),
                    CoachId: r.CoachId,
                    CoachName: r.CoachName,
                    ScheduleTimeUtc: r.ScheduleTimeUtc,
                    ScheduleTimeLocal: CenterTime.ToLocal(r.ScheduleTimeUtc),
                    DurationMinutes: r.DurationMinutes,
                    LifecycleStatus: x.Lifecycle,
                    ApprovalStatus: r.ApprovalStatus,
                    Status: r.Status,
                    Capacity: safeCap,
                    CurrentEnrolled: safeEnr,
                    AvailableSpots: available,
                    FillRatePercent: fillRate);
            })
            .OrderByDescending(x => x.LifecycleStatus == ClassLifecycleStatuses.Active)
            .ThenByDescending(x => x.FillRatePercent)
            .ThenByDescending(x => x.CurrentEnrolled)
            .ThenBy(x => x.ScheduleTimeUtc)
            .ToArray();
    }

    private static string NormalizeRoomDisplay(string? room) =>
        string.IsNullOrWhiteSpace(room) ? UnassignedRoomLabel : room.Trim();
}
