using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using SmartGym.Api.Security;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Reports;

namespace SmartGym.Api.Endpoints.Reports;

public static class BookingReportEndpoints
{
    public static IEndpointRouteBuilder MapBookingReportEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/reports")
            .WithTags("Flow 3 - Reports")
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly);

        group.MapGet("/bookings", async (
            string? from,
            string? to,
            [FromServices] IBookingReportReader reader,
            CancellationToken ct) =>
        {
            var (fromUtc, toUtc) = ResolveRange(from, to);
            return Results.Ok(await reader.GetAsync(fromUtc, toUtc, ct));
        })
        .WithSummary("Báo cáo trạng thái đặt lớp (đủ 6 trạng thái) và đối soát current_enrolled vs booking chiếm chỗ");

        group.MapGet("/bookings.csv", async (
            string? from,
            string? to,
            [FromServices] IBookingReportReader reader,
            CancellationToken ct) =>
        {
            var (fromUtc, toUtc) = ResolveRange(from, to);
            var data = await reader.GetAsync(fromUtc, toUtc, ct);
            var sb = new StringBuilder();
            sb.AppendLine("record_type,from_utc,to_utc,total,pending,confirmed,waiting,cancelled,rejected,class_cancelled,occupying_seats,cancellation_rate_percent,discrepancy_classes_count,class_id,class_name,schedule_time_utc,room_id,room_name,class_capacity,room_max_capacity,effective_capacity,recorded_enrolled,occupying_bookings,waiting_bookings,cancelled_bookings,has_discrepancy");
            var summaryRow = new string?[26];
            summaryRow[0] = "summary";
            summaryRow[1] = data.FromUtc.ToString("O", CultureInfo.InvariantCulture);
            summaryRow[2] = data.ToUtc.ToString("O", CultureInfo.InvariantCulture);
            summaryRow[3] = data.Total.ToString(CultureInfo.InvariantCulture);
            summaryRow[4] = data.Pending.ToString(CultureInfo.InvariantCulture);
            summaryRow[5] = data.Confirmed.ToString(CultureInfo.InvariantCulture);
            summaryRow[6] = data.Waiting.ToString(CultureInfo.InvariantCulture);
            summaryRow[7] = data.Cancelled.ToString(CultureInfo.InvariantCulture);
            summaryRow[8] = data.Rejected.ToString(CultureInfo.InvariantCulture);
            summaryRow[9] = data.ClassCancelled.ToString(CultureInfo.InvariantCulture);
            summaryRow[10] = data.OccupyingSeats.ToString(CultureInfo.InvariantCulture);
            summaryRow[11] = data.CancellationRatePercent.ToString(CultureInfo.InvariantCulture);
            summaryRow[12] = data.DiscrepancyClassesCount.ToString(CultureInfo.InvariantCulture);
            AppendCsvRow(sb, summaryRow);

            foreach (var item in data.Reconciliation)
            {
                var reconciliationRow = new string?[26];
                reconciliationRow[0] = "reconciliation";
                reconciliationRow[13] = item.ClassId.ToString();
                reconciliationRow[14] = Csv(item.ClassName);
                reconciliationRow[15] = item.ScheduleTimeUtc.ToString("O", CultureInfo.InvariantCulture);
                reconciliationRow[16] = item.RoomId?.ToString();
                reconciliationRow[17] = Csv(item.RoomName);
                reconciliationRow[18] = item.ClassCapacity.ToString(CultureInfo.InvariantCulture);
                reconciliationRow[19] = item.RoomMaxCapacity?.ToString(CultureInfo.InvariantCulture);
                reconciliationRow[20] = item.Capacity.ToString(CultureInfo.InvariantCulture);
                reconciliationRow[21] = item.RecordedEnrolled.ToString(CultureInfo.InvariantCulture);
                reconciliationRow[22] = item.OccupyingBookings.ToString(CultureInfo.InvariantCulture);
                reconciliationRow[23] = item.WaitingBookings.ToString(CultureInfo.InvariantCulture);
                reconciliationRow[24] = item.CancelledBookings.ToString(CultureInfo.InvariantCulture);
                reconciliationRow[25] = item.HasDiscrepancy ? "true" : "false";
                AppendCsvRow(sb, reconciliationRow);
            }
            return Results.File(
                Encoding.UTF8.GetBytes(sb.ToString()),
                "text/csv; charset=utf-8",
                "booking-report.csv");
        })
        .WithSummary("Xuất báo cáo đặt lớp dạng CSV");

        return app;
    }

    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    private static string Csv(string? value)
    {
        if (string.IsNullOrEmpty(value))
            return string.Empty;

        return $"\"{value.Replace("\"", "\"\"")}\"";
    }

    private static void AppendCsvRow(StringBuilder builder, IEnumerable<string?> values) =>
        builder.AppendLine(string.Join(",", values));

    private static (DateTime FromUtc, DateTime ToUtc) ResolveRange(string? rawFrom, string? rawTo)
    {
        var from = ParseDateOrDateTime(rawFrom, "from");
        var to = ParseDateOrDateTime(rawTo, "to");

        var toUtc = to is null
            ? DateTime.UtcNow
            : to.IsDateOnly
                ? ToVietnamStartOfDayUtc(to.Date.AddDays(1))
                : to.UtcDateTime;
        var fromUtc = from is null
            ? toUtc.AddMonths(-1)
            : from.IsDateOnly
                ? ToVietnamStartOfDayUtc(from.Date)
                : from.UtcDateTime;

        if (toUtc <= fromUtc)
        {
            throw new ValidationException("Thời điểm kết thúc (to) phải sau thời điểm bắt đầu (from).");
        }

        return (fromUtc, toUtc);
    }

    private static ParsedInput? ParseDateOrDateTime(string? rawValue, string parameterName)
    {
        if (string.IsNullOrWhiteSpace(rawValue))
        {
            return null;
        }

        var value = rawValue.Trim();
        if (DateOnly.TryParseExact(
            value,
            "yyyy-MM-dd",
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out var date))
        {
            return new ParsedInput(true, date, default);
        }

        if (DateTimeOffset.TryParse(
            value,
            CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal | DateTimeStyles.AllowWhiteSpaces,
            out var dateTimeOffset)
            && HasExplicitOffset(value))
        {
            return new ParsedInput(false, default, dateTimeOffset.UtcDateTime);
        }

        if (DateTime.TryParse(
            value,
            CultureInfo.InvariantCulture,
            DateTimeStyles.AllowWhiteSpaces,
            out var dateTime))
        {
            var utc = dateTime.Kind switch
            {
                DateTimeKind.Utc => dateTime,
                DateTimeKind.Local => dateTime.ToUniversalTime(),
                _ => DateTime.SpecifyKind(dateTime - VietnamOffset, DateTimeKind.Utc)
            };
            return new ParsedInput(false, default, utc);
        }

        throw new ValidationException($"Tham số '{parameterName}' không đúng định dạng ngày/giờ hợp lệ.");
    }

    private static bool HasExplicitOffset(string value) =>
        value.EndsWith('Z')
        || value.EndsWith('z')
        || value.Contains('+', StringComparison.Ordinal)
        || (value.IndexOf('T', StringComparison.OrdinalIgnoreCase) >= 0
            && value.LastIndexOf('-') > value.IndexOf('T', StringComparison.OrdinalIgnoreCase));

    private static DateTime ToVietnamStartOfDayUtc(DateOnly date) =>
        DateTime.SpecifyKind(date.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc) - VietnamOffset;

    private sealed record ParsedInput(bool IsDateOnly, DateOnly Date, DateTime UtcDateTime);
}
