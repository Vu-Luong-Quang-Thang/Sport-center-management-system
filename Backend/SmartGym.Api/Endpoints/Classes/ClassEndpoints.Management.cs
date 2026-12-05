using SmartGym.Api.Filters;
using SmartGym.Application.Classes;
using SmartGym.Domain.Enums;

namespace SmartGym.Api.Endpoints.Classes;

public static partial class ClassEndpoints
{
    static partial void MapClassManagementRoutes(RouteGroupBuilder group)
    {
        group.MapPost("", async (
                CreateClassRequest request,
                IClassService classService,
                CancellationToken cancellationToken) =>
            {
                var created = await classService.CreateClassesAsync(request, cancellationToken);
                return Results.Created($"/api/classes/{created[0].Id}", created);
            })
            .RequireRoles(UserRole.CenterManager)
            .WithName("CreateClasses")
            .WithSummary("Quản lý tạo lớp học đơn hoặc định kỳ (trực tiếp approved)")
            .Produces<IReadOnlyList<ClassResponse>>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPut("/{id:guid}", async (
                Guid id,
                UpdateClassRequest request,
                IClassService classService,
                CancellationToken cancellationToken) =>
            Results.Ok(await classService.UpdateClassAsync(id, request, cancellationToken)))
            .RequireRoles(UserRole.CenterManager)
            .WithName("UpdateClass")
            .WithSummary("Quản lý cập nhật hoặc dời lịch lớp học (kiểm tra lại xung đột HLV/phòng)")
            .Produces<ClassResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/{id:guid}/cancel", async (
                Guid id,
                IClassService classService,
                CancellationToken cancellationToken) =>
            Results.Ok(await classService.CancelClassAsync(id, cancellationToken)))
            .RequireRoles(UserRole.CenterManager)
            .WithName("CancelClass")
            .WithSummary("Quản lý hủy mềm lớp học và cập nhật trạng thái đặt lớp liên quan")
            .Produces<ClassActionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);
    }
}
