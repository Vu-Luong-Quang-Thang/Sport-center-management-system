using SmartGym.Api.Security;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Facilities;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Enums;

namespace SmartGym.Api.Endpoints.Catalog;

public static class RoomAndOptionsEndpoints
{
    public static IEndpointRouteBuilder MapRoomAndOptionsEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/catalog/options", (IRoomService service) =>
                Results.Ok(service.GetCatalogOptions()))
            .WithTags("Catalog")
            .WithSummary("Lấy danh sách cố định mục tiêu tập luyện, trình độ, loại lớp và loại phòng");

        var facilities = app.MapGroup("/api/facilities").WithTags("Facilities & Rooms");

        facilities.MapGet("/{facilityId:guid}/rooms", async (
            Guid facilityId,
            bool? includeInactive,
            Guid? sportId,
            ICurrentUserService currentUser,
            IRoomService service,
            CancellationToken cancellationToken) =>
        {
            var allowInactive = includeInactive == true && IsCenterManager(currentUser);
            return Results.Ok(await service.GetRoomsByFacilityAsync(facilityId, allowInactive, sportId, cancellationToken));
        }).WithSummary("Lấy danh sách phòng tập của cơ sở (có thể lọc theo bộ môn)");

        facilities.MapPost("/{facilityId:guid}/rooms", async (
            Guid facilityId,
            RoomWriteRequest request,
            IRoomService service,
            CancellationToken cancellationToken) =>
        {
            var created = await service.CreateRoomAsync(facilityId, request, cancellationToken);
            return Results.Created($"/api/facilities/{facilityId}/rooms/{created.Id}", created);
        })
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Tạo phòng tập mới cho cơ sở (Center Manager)");

        facilities.MapPut("/{facilityId:guid}/rooms/{roomId:guid}", async (
            Guid facilityId,
            Guid roomId,
            RoomWriteRequest request,
            IRoomService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.UpdateRoomAsync(facilityId, roomId, request, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Cập nhật phòng tập của cơ sở (Center Manager)");

        facilities.MapDelete("/{facilityId:guid}/rooms/{roomId:guid}", async (
            Guid facilityId,
            Guid roomId,
            IRoomService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.DeleteRoomAsync(facilityId, roomId, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Xóa hoặc vô hiệu hóa mềm phòng tập (Center Manager)");

        facilities.MapGet("/{facilityId:guid}/sports", async (
            Guid facilityId,
            bool? includeInactive,
            ICurrentUserService currentUser,
            IRoomService service,
            CancellationToken cancellationToken) =>
        {
            var allowInactive = includeInactive == true && IsCenterManager(currentUser);
            return Results.Ok(await service.GetFacilitySportsAsync(facilityId, allowInactive, cancellationToken));
        }).WithSummary("Lấy danh sách bộ môn đang triển khai tại cơ sở");

        facilities.MapPut("/{facilityId:guid}/sports", async (
            Guid facilityId,
            UpdateFacilitySportsRequest request,
            IRoomService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.ReplaceFacilitySportsAsync(facilityId, request, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Cập nhật danh sách bộ môn triển khai tại cơ sở (Center Manager)");

        facilities.MapGet("/{facilityId:guid}/coaches", async (
            Guid facilityId,
            Guid? sportId,
            bool? includeInactive,
            ICurrentUserService currentUser,
            IRoomService service,
            CancellationToken cancellationToken) =>
        {
            var allowInactive = includeInactive == true && IsCenterManager(currentUser);
            var list = await service.GetCoachesByFacilityAsync(facilityId, sportId, allowInactive, cancellationToken);
            if (!currentUser.IsAuthenticated)
            {
                list = list.Select(c => c with { Email = null }).ToArray();
            }
            return Results.Ok(list);
        }).WithSummary("Lấy danh sách huấn luyện viên trực thuộc cơ sở (có thể lọc theo bộ môn)");

        app.MapPut("/api/coaches/{coachId:guid}/facility", async (
            Guid coachId,
            AssignCoachFacilityRequest request,
            IRoomService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.AssignCoachFacilityAsync(coachId, request, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithTags("Coaches")
        .WithSummary("Gán hoặc đổi cơ sở trực thuộc của huấn luyện viên (1 HLV = 1 cơ sở)");

        return app;
    }

    private static bool IsCenterManager(ICurrentUserService currentUser) =>
        currentUser.IsAuthenticated
        && RoleNames.TryParseUserRole(currentUser.Role, out var role)
        && role == UserRole.CenterManager;
}

