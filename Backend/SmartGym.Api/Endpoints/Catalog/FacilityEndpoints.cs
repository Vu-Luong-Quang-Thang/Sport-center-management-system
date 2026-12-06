using SmartGym.Api.Security;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Facilities;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Enums;

namespace SmartGym.Api.Endpoints.Catalog;

public static class FacilityEndpoints
{
    public static IEndpointRouteBuilder MapFacilityEndpoints(this IEndpointRouteBuilder app)
    {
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

        return app;
    }

    private static bool IsCenterManager(ICurrentUserService currentUser) =>
        currentUser.IsAuthenticated
        && RoleNames.TryParseUserRole(currentUser.Role, out var role)
        && role == UserRole.CenterManager;
}
