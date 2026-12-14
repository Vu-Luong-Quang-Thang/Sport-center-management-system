using SmartGym.Api.Filters;
using SmartGym.Application.Classes;
using SmartGym.Domain.Enums;

namespace SmartGym.Api.Endpoints.Classes;

/// <summary>
/// Class management, recurring schedule preview, coach proposals, approval, rescheduling, and cancellation endpoints (<c>/api/classes</c>).
/// </summary>
public static partial class ClassEndpoints
{
    public static IEndpointRouteBuilder MapClassEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/classes").WithTags("Classes");

        group.MapPost("/schedule-preview", (
                SchedulePreviewRequest request,
                IClassService classService) =>
            Results.Ok(classService.PreviewSchedule(request)))
            .RequireRoles(UserRole.CenterManager, UserRole.Coach)
            .WithName("PreviewClassSchedule")
            .WithSummary("Xem trước lịch lớp học đơn hoặc lặp lại theo tuần (không lưu DB)")
            .Produces<SchedulePreviewResult>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("", async (
                [AsParameters] ClassQueryFilter filter,
                IClassService classService,
                CancellationToken cancellationToken) =>
            Results.Ok(await classService.GetClassesAsync(filter, cancellationToken)))
            .AllowAnonymous()
            .WithName("GetClasses")
            .WithSummary("Lấy danh sách lớp học (lọc theo bộ môn, cơ sở, HLV, ngày, trình độ, phòng)")
            .Produces<IReadOnlyList<ClassResponse>>(StatusCodes.Status200OK);

        group.MapGet("/available", async (
                [AsParameters] ClassQueryFilter filter,
                IClassService classService,
                CancellationToken cancellationToken) =>
            Results.Ok(await classService.GetAvailableClassesAsync(filter, cancellationToken)))
            .AllowAnonymous()
            .WithName("GetAvailableClasses")
            .WithSummary("Lấy danh sách lớp học đang mở và sắp diễn ra cho hội viên")
            .Produces<IReadOnlyList<ClassResponse>>(StatusCodes.Status200OK);

        group.MapGet("/{id:guid}", async (
                Guid id,
                IClassService classService,
                CancellationToken cancellationToken) =>
            {
                var detail = await classService.GetClassDetailAsync(id, cancellationToken);
                return detail is null
                    ? Results.NotFound(new { message = "Không tìm thấy lớp học." })
                    : Results.Ok(detail);
            })
            .AllowAnonymous()
            .WithName("GetClassDetail")
            .WithSummary("Xem chi tiết một lớp học")
            .Produces<ClassDetailResponse>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status404NotFound);

        MapClassManagementRoutes(group);
        MapClassProposalRoutes(group);

        app.MapGet("/api/facilities/{facilityId:guid}/rooms/{roomId:guid}/availability", async (
                Guid facilityId,
                Guid roomId,
                DateOnly date,
                Guid? coachId,
                IClassService classService,
                CancellationToken cancellationToken) =>
            Results.Ok(await classService.GetRoomAvailabilityAsync(facilityId, roomId, date, coachId, cancellationToken)))
            .RequireRoles(UserRole.CenterManager, UserRole.Coach)
            .WithTags("Classes")
            .WithName("GetRoomAvailability")
            .WithSummary("Xem khung giờ bận và trống của phòng tập (và HLV) theo ngày")
            .Produces<RoomAvailabilityResponse>(StatusCodes.Status200OK);

        return app;
    }

    static partial void MapClassManagementRoutes(RouteGroupBuilder group);

    static partial void MapClassProposalRoutes(RouteGroupBuilder group);
}
