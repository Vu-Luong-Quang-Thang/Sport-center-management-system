using SmartGym.Api.Security;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Catalog;
using SmartGym.Application.Facilities;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Enums;

namespace SmartGym.Api.Endpoints.Catalog;

public static class FacilityEndpoints
{
    public static IEndpointRouteBuilder MapFacilityEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/catalog/options", () => TypedResults.Ok(CatalogOptionsResponse.CreateDefault()))
            .WithTags("Catalog Options")
            .WithSummary("Lấy danh sách cố định mục tiêu tập luyện, trình độ, loại lớp, loại phòng và phạm vi gói");

        var group = app.MapGroup("/api/facilities").WithTags("Facilities");

        group.MapGet("", async (
            bool? includeInactive,
            ICurrentUserService currentUser,
            IFacilityService service,
            CancellationToken cancellationToken) =>
        {
            var allowInactive = includeInactive == true && IsCenterManager(currentUser);
            return Results.Ok(await service.GetFacilitiesAsync(allowInactive, cancellationToken));
        }).WithSummary("Lấy danh sách cơ sở / phòng tập (chỉ Center Manager mới xem được cơ sở ngừng hoạt động)");

        group.MapGet("/{id:guid}", async (
            Guid id,
            bool? includeInactive,
            ICurrentUserService currentUser,
            IFacilityService service,
            CancellationToken cancellationToken) =>
        {
            var allowInactive = includeInactive == true && IsCenterManager(currentUser);
            return Results.Ok(await service.GetFacilityAsync(id, allowInactive, cancellationToken));
        }).WithSummary("Xem chi tiết một cơ sở / phòng tập");

        group.MapPost("", async (
            FacilityWriteRequest request,
            IFacilityService service,
            CancellationToken cancellationToken) =>
        {
            var created = await service.CreateFacilityAsync(request, cancellationToken);
            return Results.Created($"/api/facilities/{created.Id}", created);
        })
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Tạo cơ sở / phòng tập mới (Center Manager)");

        group.MapPut("/{id:guid}", async (
            Guid id,
            FacilityWriteRequest request,
            IFacilityService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.UpdateFacilityAsync(id, request, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Cập nhật thông tin cơ sở / phòng tập (Center Manager)");

        group.MapPost("/{id:guid}/deactivate", async (
            Guid id,
            IFacilityService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.DeactivateFacilityAsync(id, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Ngừng hoạt động cơ sở / phòng tập (chặn nếu còn lớp sắp diễn ra)");

        group.MapPost("/{id:guid}/reactivate", async (
            Guid id,
            IFacilityService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.ReactivateFacilityAsync(id, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Kích hoạt lại cơ sở / phòng tập (Center Manager)");

        group.MapDelete("/{id:guid}", async (
            Guid id,
            IFacilityService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.DeleteFacilityAsync(id, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Xóa hoặc vô hiệu hóa mềm cơ sở / phòng tập (Center Manager)");

        // ── Facility Rooms (P0) ──
        group.MapGet("/{facilityId:guid}/rooms", async (
            Guid facilityId,
            Guid? sportId,
            bool? includeInactive,
            ICurrentUserService currentUser,
            IFacilityCatalogService service,
            CancellationToken cancellationToken) =>
        {
            var allowInactive = includeInactive == true && IsCenterManager(currentUser);
            var rooms = await service.GetFacilityRoomsAsync(facilityId, sportId, allowInactive, cancellationToken);
            return TypedResults.Ok(rooms);
        })
        .WithSummary("Lấy danh sách phòng tập thuộc cơ sở (hỗ trợ lọc theo bộ môn, ưu tiên phòng chuyên biệt)");

        group.MapPost("/{facilityId:guid}/rooms", async (
            Guid facilityId,
            RoomWriteRequest request,
            IFacilityCatalogService service,
            CancellationToken cancellationToken) =>
        {
            var created = await service.CreateRoomAsync(facilityId, request, cancellationToken);
            return TypedResults.Created($"/api/facilities/{facilityId}/rooms/{created.Id}", created);
        })
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Tạo phòng tập mới trong cơ sở (Center Manager)");

        group.MapPut("/{facilityId:guid}/rooms/{roomId:guid}", async (
            Guid facilityId,
            Guid roomId,
            RoomWriteRequest request,
            IFacilityCatalogService service,
            CancellationToken cancellationToken) =>
        {
            var updated = await service.UpdateRoomAsync(facilityId, roomId, request, cancellationToken);
            return TypedResults.Ok(updated);
        })
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Cập nhật phòng tập (chặn giảm sức chứa nhỏ hơn sĩ số lớp sắp diễn ra)");

        group.MapDelete("/{facilityId:guid}/rooms/{roomId:guid}", async (
            Guid facilityId,
            Guid roomId,
            IFacilityCatalogService service,
            CancellationToken cancellationToken) =>
        {
            var result = await service.DeleteRoomAsync(facilityId, roomId, cancellationToken);
            return TypedResults.Ok(result);
        })
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Xóa hoặc ngừng hoạt động mềm phòng tập (chặn nếu còn lớp sắp diễn ra)");

        // ── Facility Sports (P0) ──
        group.MapGet("/{facilityId:guid}/sports", async (
            Guid facilityId,
            bool? includeInactive,
            ICurrentUserService currentUser,
            IFacilityCatalogService service,
            CancellationToken cancellationToken) =>
        {
            var allowInactive = includeInactive == true && IsCenterManager(currentUser);
            var sports = await service.GetFacilitySportsAsync(facilityId, allowInactive, cancellationToken);
            return TypedResults.Ok(sports);
        })
        .WithSummary("Lấy danh sách bộ môn tổ chức tại cơ sở");

        group.MapPut("/{facilityId:guid}/sports", async (
            Guid facilityId,
            UpdateFacilitySportsRequest request,
            IFacilityCatalogService service,
            CancellationToken cancellationToken) =>
        {
            var updated = await service.ReplaceFacilitySportsAsync(facilityId, request, cancellationToken);
            return TypedResults.Ok(updated);
        })
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Cập nhật danh sách bộ môn tổ chức tại cơ sở (Center Manager)");

        // ── Facility Coaches Cascading Filter (P0) ──
        group.MapGet("/{facilityId:guid}/coaches", async (
            Guid facilityId,
            Guid? sportId,
            bool? includeInactive,
            ICurrentUserService currentUser,
            IFacilityCatalogService service,
            CancellationToken cancellationToken) =>
        {
            var isManager = IsCenterManager(currentUser);
            var allowInactive = includeInactive == true && isManager;
            var coaches = await service.GetFacilityCoachesAsync(
                facilityId,
                sportId,
                allowInactive,
                includeEmail: isManager,
                cancellationToken);
            return TypedResults.Ok(coaches);
        })
        .RequireAuthorization()
        .WithSummary("Lọc huấn luyện viên trực thuộc cơ sở (tùy chọn lọc thêm theo bộ môn chuyên môn)");

        return app;
    }

    private static bool IsCenterManager(ICurrentUserService currentUser) =>
        currentUser.IsAuthenticated
        && RoleNames.TryParseUserRole(currentUser.Role, out var role)
        && role == UserRole.CenterManager;
}
