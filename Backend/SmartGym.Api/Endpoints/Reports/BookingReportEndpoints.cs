using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using SmartGym.Api.Security;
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
            DateTime? from,
            DateTime? to,
            [FromServices] IBookingReportReader reader,
            CancellationToken ct) =>
        {
            var (fromUtc, toUtc) = ResolveRange(from, to);
            return Results.Ok(await reader.GetAsync(fromUtc, toUtc, ct));
        })
        .WithSummary("Báo cáo trạng thái đặt lớp (đủ 6 trạng thái) và đối soát current_enrolled vs booking chiếm chỗ");

        group.MapGet("/bookings.csv", async (
            DateTime? from,
            DateTime? to,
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
            return Results.File(
                Encoding.UTF8.GetBytes(sb.ToString()),
                "text/csv; charset=utf-8",
                "booking-report.csv");
        })
        .WithSummary("Xuất báo cáo đặt lớp dạng CSV");

        return app;
    }

    private static (DateTime FromUtc, DateTime ToUtc) ResolveRange(DateTime? from, DateTime? to)
    {
        var toUtc = to is null ? DateTime.UtcNow : NormalizeToUtc(to.Value);
        var fromUtc = from is null ? toUtc.AddMonths(-1) : NormalizeToUtc(from.Value);
        return (fromUtc, toUtc);
    }

    private static DateTime NormalizeToUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value.AddHours(-7), DateTimeKind.Utc)
    };
}
