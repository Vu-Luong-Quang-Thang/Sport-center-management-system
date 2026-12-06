using Microsoft.AspNetCore.Mvc;
using SmartGym.Api.Filters;
using SmartGym.Application.Classes;
using SmartGym.Domain.Enums;

namespace SmartGym.Api.Endpoints.Classes;

public static partial class ClassEndpoints
{
    static partial void MapClassProposalRoutes(RouteGroupBuilder group)
    {
        group.MapPost("/proposals", async (
                CreateClassProposalRequest request,
                IClassService classService,
                CancellationToken cancellationToken) =>
            {
                var created = await classService.ProposeClassesAsync(request, cancellationToken);
                return Results.Created($"/api/classes/{created[0].Id}", created);
            })
            .RequireRoles(UserRole.Coach)
            .WithName("ProposeClasses")
            .WithSummary("Huấn luyện viên đề xuất mở lớp học mới (pending, tối thiểu trước 24 giờ)")
            .Produces<IReadOnlyList<ClassResponse>>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapGet("/proposals/my", async (
                [FromQuery] string? approvalStatus,
                IClassService classService,
                CancellationToken cancellationToken) =>
            Results.Ok(await classService.GetMyProposalsAsync(approvalStatus, cancellationToken)))
            .RequireRoles(UserRole.Coach)
            .WithName("GetMyClassProposals")
            .WithSummary("Huấn luyện viên xem các lớp và đề xuất mở lớp của mình (tùy chọn lọc theo approvalStatus)")
            .Produces<IReadOnlyList<ClassResponse>>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/proposals/pending", async (
                IClassService classService,
                CancellationToken cancellationToken) =>
            Results.Ok(await classService.GetPendingProposalsAsync(cancellationToken)))
            .RequireRoles(UserRole.CenterManager)
            .WithName("GetPendingClassProposals")
            .WithSummary("Quản lý xem danh sách đề xuất lớp học đang chờ duyệt")
            .Produces<IReadOnlyList<ClassResponse>>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapDelete("/proposals/{id:guid}", async (
                Guid id,
                IClassService classService,
                CancellationToken cancellationToken) =>
            Results.Ok(await classService.WithdrawProposalAsync(id, cancellationToken)))
            .RequireRoles(UserRole.Coach)
            .WithName("WithdrawClassProposal")
            .WithSummary("Huấn luyện viên thu hồi đề xuất lớp học đang ở trạng thái pending")
            .Produces<ClassActionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPut("/{id:guid}/approve", async (
                Guid id,
                IClassService classService,
                CancellationToken cancellationToken) =>
            Results.Ok(await classService.ApproveClassAsync(id, cancellationToken)))
            .RequireRoles(UserRole.CenterManager)
            .WithName("ApproveClassProposal")
            .WithSummary("Quản lý duyệt đề xuất mở lớp (kiểm tra lại xung đột HLV/phòng theo transaction)")
            .Produces<ClassActionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPut("/{id:guid}/reject", async (
                Guid id,
                [FromBody] RejectClassProposalRequest request,
                IClassService classService,
                CancellationToken cancellationToken) =>
            Results.Ok(await classService.RejectClassAsync(id, request, cancellationToken)))
            .RequireRoles(UserRole.CenterManager)
            .WithName("RejectClassProposal")
            .WithSummary("Quản lý từ chối đề xuất mở lớp kèm lý do")
            .Produces<ClassActionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);
    }
}
