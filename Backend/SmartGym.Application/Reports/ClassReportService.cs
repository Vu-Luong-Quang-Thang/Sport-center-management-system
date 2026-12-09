using System.Globalization;
using SmartGym.Application.Common;
using SmartGym.Application.Common.Exceptions;

namespace SmartGym.Application.Reports;

public sealed class ClassReportService(
    IClassReportRepository repository,
    IClassReportExporter exporter,
    TimeProvider? timeProvider = null) : IClassReportService
{
    private const int DefaultRangeDays = 30;
    private const int MaxRangeDays = 731;
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;

    public async Task<ClassReportSummary> GetReportAsync(
        ClassReportQuery query,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);

        var nowUtc = _timeProvider.GetUtcNow();
        var todayLocal = DateOnly.FromDateTime(CenterTime.ToLocal(nowUtc));
        var (fromUtc, toUtc, fromDate, toDate) = ResolveRange(query.From, query.To, todayLocal);

        var sportId = ValidateOptionalGuid(query.SportId, "SportId");
        var facilityId = ValidateOptionalGuid(query.FacilityId, "FacilityId");
        var room = NormalizeOptionalText(query.Room);
        var approvalStatus = NormalizeOptionalApprovalStatus(query.ApprovalStatus);

        var records = await repository.GetClassesInRangeAsync(fromUtc, toUtc, cancellationToken);
        var filtered = records
            .Where(r => MatchesFilters(r, sportId, facilityId, room, approvalStatus))
            .ToArray();

        return ClassReportAggregator.BuildSummary(
            fromUtc,
            toUtc,
            fromDate,
            toDate,
            nowUtc,
            new ClassReportFilters(sportId, facilityId, room, approvalStatus),
            filtered);
    }

    public async Task<ClassReportFileResult> ExportReportAsync(
        ClassReportQuery query,
        string? format,
        CancellationToken cancellationToken = default)
    {
        var normalizedFormat = NormalizeExportFormat(format);
        var summary = await GetReportAsync(query, cancellationToken);
        return exporter.Export(summary, normalizedFormat);
    }

    private static (DateTime FromUtc, DateTime ToUtc, DateOnly FromDate, DateOnly ToDate) ResolveRange(
        string? rawFrom,
        string? rawTo,
        DateOnly todayLocal)
    {
        var hasFrom = !string.IsNullOrWhiteSpace(rawFrom);
        var hasTo = !string.IsNullOrWhiteSpace(rawTo);

        var parsedFrom = hasFrom ? ParseDateOrDateTime(rawFrom!, "from") : (ParsedInput?)null;
        var parsedTo = hasTo ? ParseDateOrDateTime(rawTo!, "to") : (ParsedInput?)null;

        if ((parsedFrom is null || parsedFrom.IsDateOnly) && (parsedTo is null || parsedTo.IsDateOnly))
        {
            var toDate = parsedTo?.DateOnlyValue ?? todayLocal;
            var fromDate = parsedFrom?.DateOnlyValue ?? toDate.AddDays(-(DefaultRangeDays - 1));

            if (fromDate > toDate)
            {
                throw new ValidationException("Ngày bắt đầu (from) không được lớn hơn ngày kết thúc (to).");
            }

            var spanDays = toDate.DayNumber - fromDate.DayNumber + 1;
            if (spanDays > MaxRangeDays)
            {
                throw new ValidationException($"Khoảng thời gian báo cáo tối đa là {MaxRangeDays} ngày (2 năm).");
            }

            var fromUtc = ToVietnamStartOfDayUtc(fromDate);
            var toUtc = ToVietnamStartOfDayUtc(toDate.AddDays(1));
            return (fromUtc, toUtc, fromDate, toDate);
        }

        var defaultEndUtc = ToVietnamStartOfDayUtc(todayLocal.AddDays(1));
        var resolvedToUtc = parsedTo is null
            ? defaultEndUtc
            : parsedTo.IsDateOnly
                ? ToVietnamStartOfDayUtc(parsedTo.DateOnlyValue.AddDays(1))
                : parsedTo.UtcDateTime;

        var resolvedFromUtc = parsedFrom is null
            ? resolvedToUtc.AddDays(-DefaultRangeDays)
            : parsedFrom.IsDateOnly
                ? ToVietnamStartOfDayUtc(parsedFrom.DateOnlyValue)
                : parsedFrom.UtcDateTime;

        if (resolvedToUtc <= resolvedFromUtc)
        {
            throw new ValidationException("Thời điểm kết thúc (to) phải sau thời điểm bắt đầu (from).");
        }

        if ((resolvedToUtc - resolvedFromUtc).TotalDays > MaxRangeDays)
        {
            throw new ValidationException($"Khoảng thời gian báo cáo tối đa là {MaxRangeDays} ngày (2 năm).");
        }

        var resolvedFromDate = DateOnly.FromDateTime(CenterTime.ToLocal(resolvedFromUtc));
        var resolvedToDate = DateOnly.FromDateTime(CenterTime.ToLocal(resolvedToUtc.AddTicks(-1)));
        return (resolvedFromUtc, resolvedToUtc, resolvedFromDate, resolvedToDate);
    }

    private static ParsedInput ParseDateOrDateTime(string rawValue, string parameterName)
    {
        var trimmed = rawValue.Trim();

        if (DateOnly.TryParseExact(trimmed, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var exactDate))
        {
            return new ParsedInput(true, exactDate, default);
        }

        if (DateTimeOffset.TryParse(
            trimmed,
            CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal | DateTimeStyles.AllowWhiteSpaces,
            out var dto) && HasExplicitOffset(trimmed))
        {
            return new ParsedInput(false, default, dto.UtcDateTime);
        }

        if (DateTime.TryParse(trimmed, CultureInfo.InvariantCulture, DateTimeStyles.AllowWhiteSpaces, out var dt))
        {
            var utc = dt.Kind switch
            {
                DateTimeKind.Utc => dt,
                DateTimeKind.Local => dt.ToUniversalTime(),
                _ => DateTime.SpecifyKind(dt.Subtract(VietnamOffset), DateTimeKind.Utc)
            };
            return new ParsedInput(false, default, utc);
        }

        throw new ValidationException($"Tham số '{parameterName}' không đúng định dạng ngày/giờ hợp lệ.");
    }

    private static bool HasExplicitOffset(string input) =>
        input.EndsWith('Z')
        || input.EndsWith('z')
        || input.Contains('+', StringComparison.Ordinal)
        || (input.IndexOf('T', StringComparison.OrdinalIgnoreCase) >= 0
            && input.LastIndexOf('-') > input.IndexOf('T', StringComparison.OrdinalIgnoreCase));

    private static DateTime ToVietnamStartOfDayUtc(DateOnly localDate) =>
        DateTime.SpecifyKind(localDate.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc) - VietnamOffset;

    private static Guid? ValidateOptionalGuid(Guid? value, string fieldName)
    {
        if (value is null)
        {
            return null;
        }

        if (value == Guid.Empty)
        {
            throw new ValidationException($"{fieldName} không hợp lệ.");
        }

        return value;
    }

    private static string? NormalizeOptionalText(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string? NormalizeOptionalApprovalStatus(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var normalized = value.Trim().ToLowerInvariant();
        return normalized is "approved" or "pending" or "rejected"
            ? normalized
            : throw new ValidationException("Tham số approvalStatus chỉ hỗ trợ 'approved', 'pending' hoặc 'rejected'.");
    }

    private static string NormalizeExportFormat(string? format)
    {
        if (string.IsNullOrWhiteSpace(format))
        {
            return ClassReportExportFormats.Pdf;
        }

        var normalized = format.Trim().ToLowerInvariant();
        return normalized switch
        {
            ClassReportExportFormats.Pdf => ClassReportExportFormats.Pdf,
            ClassReportExportFormats.Xlsx or ClassReportExportFormats.ExcelAlias => ClassReportExportFormats.Xlsx,
            ClassReportExportFormats.Csv => ClassReportExportFormats.Csv,
            _ => throw new ValidationException("Định dạng xuất báo cáo chỉ hỗ trợ 'pdf', 'xlsx' hoặc 'csv'.")
        };
    }

    private static bool MatchesFilters(
        ClassReportRecord record,
        Guid? sportId,
        Guid? facilityId,
        string? room,
        string? approvalStatus)
    {
        if (sportId is { } sId && record.SportId != sId)
        {
            return false;
        }

        if (facilityId is { } fId && record.FacilityId != fId)
        {
            return false;
        }

        if (room is not null && !string.Equals(record.Room?.Trim(), room, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        if (approvalStatus is not null && !string.Equals(record.ApprovalStatus?.Trim(), approvalStatus, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        return true;
    }

    private sealed record ParsedInput(bool IsDateOnly, DateOnly DateOnlyValue, DateTime UtcDateTime);
}
