using Microsoft.AspNetCore.Mvc;
using SmartGym.Api.Security;
using SmartGym.Application.Reports;

namespace SmartGym.Api.Endpoints.Reports;

public static class ClassReportEndpoints
{
    public static IEndpointRouteBuilder MapClassReportEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/reports")
            .WithTags("Flow 3 - Class & Capacity Reports")
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly);

        group.MapGet("/classes", async (
            string? from,
            string? to,
            Guid? sportId,
            Guid? facilityId,
            string? room,
            string? approvalStatus,
            [FromServices] IClassReportService service,
            CancellationToken ct) =>
            Results.Ok(await service.GetReportAsync(
                new ClassReportQuery(from, to, sportId, facilityId, room, approvalStatus),
                ct)))
            .WithSummary("Báo cáo hiệu suất lớp học, tỷ lệ lấp đầy, công suất cơ sở/phòng, giờ cao điểm và trạng thái hủy/đề xuất (Center Manager)")
            .Produces<ClassReportSummary>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/classes/export", async (
            string? format,
            string? from,
            string? to,
            Guid? sportId,
            Guid? facilityId,
            string? room,
            string? approvalStatus,
            [FromServices] IClassReportService service,
            CancellationToken ct) =>
        {
            var file = await service.ExportReportAsync(
                new ClassReportQuery(from, to, sportId, facilityId, room, approvalStatus),
                format,
                ct);
            return Results.File(file.Content, file.ContentType, file.FileName);
        })
        .WithSummary("Xuất báo cáo hiệu suất & công suất lớp học ra file PDF, Excel (.xlsx) hoặc CSV (Center Manager)")
        .Produces(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status401Unauthorized)
        .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/classes.csv", async (
            string? from,
            string? to,
            Guid? sportId,
            Guid? facilityId,
            string? room,
            string? approvalStatus,
            [FromServices] IClassReportService service,
            CancellationToken ct) =>
        {
            var file = await service.ExportReportAsync(
                new ClassReportQuery(from, to, sportId, facilityId, room, approvalStatus),
                ClassReportExportFormats.Csv,
                ct);
            return Results.File(file.Content, file.ContentType, "class-report.csv");
        })
        .WithSummary("Xuất báo cáo lớp học dạng CSV (Center Manager)")
        .Produces(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status401Unauthorized)
        .ProducesProblem(StatusCodes.Status403Forbidden);

        return app;
    }
}
