using SmartGym.Api.Security;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Sports;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Enums;

namespace SmartGym.Api.Endpoints.Catalog;

public static class SportEndpoints
{
    public static IEndpointRouteBuilder MapSportEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/sports").WithTags("Sports");

        group.MapGet("", async (
            bool? includeInactive,
            ICurrentUserService currentUser,
            ISportService service,
            CancellationToken cancellationToken) =>
        {
            var allowInactive = includeInactive == true && IsCenterManager(currentUser);
            return Results.Ok(await service.GetSportsAsync(allowInactive, cancellationToken));
        }).WithSummary("Lấy danh sách các bộ môn thể thao (chỉ Center Manager mới xem được bộ môn đã ngừng hoạt động)");

        group.MapGet("/{id:guid}", async (
            Guid id,
            bool? includeInactive,
            ICurrentUserService currentUser,
            ISportService service,
            CancellationToken cancellationToken) =>
        {
            var allowInactive = includeInactive == true && IsCenterManager(currentUser);
            return Results.Ok(await service.GetSportAsync(id, allowInactive, cancellationToken));
        }).WithSummary("Xem chi tiết một bộ môn thể thao");

        group.MapGet("/{id:guid}/pricing", async (
            Guid id,
            ISportService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.GetSportPricingAsync(id, cancellationToken)))
            .WithSummary("Lấy bảng giá các gói tập đang mở bán theo bộ môn (từ bảng packages + package_sports)");

        group.MapGet("/{id:guid}/coaches", async (
            Guid id,
            Guid? facilityId,
            bool? includeInactive,
            ICurrentUserService currentUser,
            ICoachSportService service,
            CancellationToken cancellationToken) =>
        {
            var isManager = IsCenterManager(currentUser);
            var allowInactive = includeInactive == true && isManager;
            return Results.Ok(await service.GetSportCoachesAsync(
                id,
                allowInactive,
                includeEmail: isManager,
                facilityId,
                cancellationToken));
        }).WithSummary("Lấy danh sách huấn luyện viên có chuyên môn phụ trách bộ môn (hỗ trợ lọc theo facilityId; ẩn email với người dùng không phải Center Manager)");

        group.MapPost("", async (
            SportWriteRequest request,
            ISportService service,
            CancellationToken cancellationToken) =>
        {
            var created = await service.CreateSportAsync(request, cancellationToken);
            return Results.Created($"/api/sports/{created.Id}", created);
        })
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Tạo bộ môn thể thao mới (Center Manager)");

        group.MapPut("/{id:guid}", async (
            Guid id,
            SportWriteRequest request,
            ISportService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.UpdateSportAsync(id, request, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Cập nhật thông tin bộ môn thể thao (Center Manager)");

        group.MapPost("/{id:guid}/deactivate", async (
            Guid id,
            ISportService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.DeactivateSportAsync(id, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Ngừng hoạt động bộ môn thể thao (chặn nếu còn lớp sắp diễn ra)");

        group.MapPost("/{id:guid}/reactivate", async (
            Guid id,
            ISportService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.ReactivateSportAsync(id, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Kích hoạt lại bộ môn thể thao (Center Manager)");

        group.MapDelete("/{id:guid}", async (
            Guid id,
            ISportService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.DeleteSportAsync(id, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Xóa hoặc vô hiệu hóa mềm bộ môn thể thao (Center Manager)");

        return app;
    }

    private static bool IsCenterManager(ICurrentUserService currentUser) =>
        currentUser.IsAuthenticated
        && RoleNames.TryParseUserRole(currentUser.Role, out var role)
        && role == UserRole.CenterManager;
}
