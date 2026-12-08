using SmartGym.Api.Security;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Sports;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Enums;

namespace SmartGym.Api.Endpoints.Catalog;

public static class CoachSportEndpoints
{
    public static IEndpointRouteBuilder MapCoachSportEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/coaches", async (
            bool? includeInactive,
            ICurrentUserService currentUser,
            ICoachSportService service,
            CancellationToken cancellationToken) =>
        {
            var isManager = IsCenterManager(currentUser);
            var allowInactive = includeInactive == true && isManager;
            return Results.Ok(await service.GetCoachesAsync(allowInactive, includeEmail: isManager, cancellationToken));
        })
        .RequireAuthorization()
        .WithTags("Coach Specializations")
        .WithSummary("Lấy danh sách huấn luyện viên (yêu cầu đăng nhập; chỉ Center Manager mới thấy email và HLV ngừng hoạt động)");

        var group = app.MapGroup("/api/coaches/{coachId:guid}/sports").WithTags("Coach Specializations");

        group.MapGet("", async (
            Guid coachId,
            bool? includeInactive,
            ICurrentUserService currentUser,
            ICoachSportService service,
            CancellationToken cancellationToken) =>
        {
            var allowInactive = includeInactive == true && IsCenterManager(currentUser);
            return Results.Ok(await service.GetCoachSportsAsync(coachId, allowInactive, cancellationToken));
        }).WithSummary("Lấy danh sách bộ môn chuyên môn của một huấn luyện viên");

        group.MapGet("/{sportId:guid}/qualified", async (
            Guid coachId,
            Guid sportId,
            ICoachSportService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.IsCoachQualifiedAsync(coachId, sportId, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.StaffOnly)
        .WithSummary("Kiểm tra huấn luyện viên có đủ chuyên môn phụ trách bộ môn hay không (Staff)");

        group.MapPut("", async (
            Guid coachId,
            AssignCoachSportsRequest request,
            ICoachSportService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.ReplaceCoachSportsAsync(coachId, request, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Cập nhật toàn bộ danh sách bộ môn chuyên môn cho huấn luyện viên (Center Manager)");

        group.MapPost("/{sportId:guid}", async (
            Guid coachId,
            Guid sportId,
            ICoachSportService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.AssignSportToCoachAsync(coachId, sportId, cancellationToken)))
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Gán thêm một bộ môn chuyên môn cho huấn luyện viên (Center Manager)");

        group.MapDelete("/{sportId:guid}", async (
            Guid coachId,
            Guid sportId,
            ICoachSportService service,
            CancellationToken cancellationToken) =>
        {
            await service.RemoveSportFromCoachAsync(coachId, sportId, cancellationToken);
            return Results.NoContent();
        })
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithSummary("Gỡ một bộ môn chuyên môn khỏi huấn luyện viên (chặn nếu còn lớp sắp diễn ra)");

        return app;
    }

    private static bool IsCenterManager(ICurrentUserService currentUser) =>
        currentUser.IsAuthenticated
        && RoleNames.TryParseUserRole(currentUser.Role, out var role)
        && role == UserRole.CenterManager;
}
