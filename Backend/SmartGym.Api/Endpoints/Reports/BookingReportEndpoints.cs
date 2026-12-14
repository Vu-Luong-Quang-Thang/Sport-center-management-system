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
            sb.AppendLine("from_utc,to_utc,total,pending,confirmed,waiting,cancelled,rejected,class_cancelled,occupying_seats,cancellation_rate_percent,discrepancy_classes_count");
            sb.AppendLine(string.Create(
                CultureInfo.InvariantCulture,
                $"{data.FromUtc:O},{data.ToUtc:O},{data.Total},{data.Pending},{data.Confirmed},{data.Waiting},{data.Cancelled},{data.Rejected},{data.ClassCancelled},{data.OccupyingSeats},{data.CancellationRatePercent},{data.DiscrepancyClassesCount}"));
            sb.AppendLine();
            sb.AppendLine("class_id,class_name,schedule_time_utc,room_id,room_name,class_capacity,room_max_capacity,effective_capacity,recorded_enrolled,occupying_bookings,waiting_bookings,cancelled_bookings,has_discrepancy");
            foreach (var item in data.Reconciliation)
            {
                sb.AppendLine(string.Join(",",
                    item.ClassId,
                    Csv(item.ClassName),
                    item.ScheduleTimeUtc.ToString("O", CultureInfo.InvariantCulture),
                    item.RoomId?.ToString() ?? string.Empty,
                    Csv(item.RoomName),
                    item.ClassCapacity.ToString(CultureInfo.InvariantCulture),
                    item.RoomMaxCapacity?.ToString(CultureInfo.InvariantCulture) ?? string.Empty,
                    item.Capacity.ToString(CultureInfo.InvariantCulture),
                    item.RecordedEnrolled.ToString(CultureInfo.InvariantCulture),
                    item.OccupyingBookings.ToString(CultureInfo.InvariantCulture),
                    item.WaitingBookings.ToString(CultureInfo.InvariantCulture),
                    item.CancelledBookings.ToString(CultureInfo.InvariantCulture),
                    item.HasDiscrepancy ? "true" : "false"));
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
