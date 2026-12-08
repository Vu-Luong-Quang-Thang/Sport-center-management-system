using Microsoft.AspNetCore.Mvc;
using SmartGym.Api.Security;
using SmartGym.Application.Reports;

namespace SmartGym.Api.Endpoints.Reports;

public static class MemberRevenueReportEndpoints
{
    public static IEndpointRouteBuilder MapMemberRevenueReportEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/reports")
            .WithTags("Flow 3 - Member & Revenue Reports")
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly);

        group.MapGet("/revenue", async (
            DateOnly? from,
            DateOnly? to,
            string? groupBy,
            string? paymentMethod,
            string? packageId,
            Guid? sportId,
            [FromServices] IMemberRevenueReportService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.GetRevenueReportAsync(
                new RevenueReportQuery(from, to, groupBy, paymentMethod, packageId, sportId),
                cancellationToken)))
            .WithSummary("Báo cáo doanh thu tổng hợp theo thời gian, phương thức thanh toán, gói tập và bộ môn (Center Manager)");

        group.MapGet("/revenue/export", async (
            string? format,
            DateOnly? from,
            DateOnly? to,
            string? groupBy,
            string? paymentMethod,
            string? packageId,
            Guid? sportId,
            [FromServices] IMemberRevenueReportService service,
            CancellationToken cancellationToken) =>
        {
            var file = await service.ExportRevenueReportAsync(
                new RevenueReportQuery(from, to, groupBy, paymentMethod, packageId, sportId),
                format,
                cancellationToken);
            return Results.File(file.Content, file.ContentType, file.FileName);
        })
        .WithSummary("Xuất báo cáo doanh thu ra file PDF hoặc Excel (.xlsx) (Center Manager)");

        group.MapGet("/members", async (
            DateOnly? from,
            DateOnly? to,
            string? groupBy,
            int? expiringWithinDays,
            string? packageId,
            Guid? sportId,
            [FromServices] IMemberRevenueReportService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.GetMemberReportAsync(
                new MemberReportQuery(from, to, groupBy, expiringWithinDays, packageId, sportId),
                cancellationToken)))
            .WithSummary("Báo cáo tăng trưởng hội viên, trạng thái gói tập và danh sách sắp hết hạn (Center Manager)");

        group.MapGet("/members/export", async (
            string? format,
            DateOnly? from,
            DateOnly? to,
            string? groupBy,
            int? expiringWithinDays,
            string? packageId,
            Guid? sportId,
            [FromServices] IMemberRevenueReportService service,
            CancellationToken cancellationToken) =>
        {
            var file = await service.ExportMemberReportAsync(
                new MemberReportQuery(from, to, groupBy, expiringWithinDays, packageId, sportId),
                format,
                cancellationToken);
            return Results.File(file.Content, file.ContentType, file.FileName);
        })
        .WithSummary("Xuất báo cáo hội viên và gói tập ra file PDF hoặc Excel (.xlsx) (Center Manager)");

        return app;
    }
}
