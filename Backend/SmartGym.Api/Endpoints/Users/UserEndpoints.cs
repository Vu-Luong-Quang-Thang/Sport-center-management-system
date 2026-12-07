using Microsoft.AspNetCore.Authorization;
using SmartGym.Api.Security;
using SmartGym.Application.Users;

namespace SmartGym.Api.Endpoints.Users;

public static class UserEndpoints
{
    public static IEndpointRouteBuilder MapUserEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/users")
            .WithTags("Users")
            .RequireAuthorization();

        group.MapGet("/me", async (IUserService service, CancellationToken cancellationToken) =>
            Results.Ok(await service.GetMyProfileAsync(cancellationToken)));

        group.MapPut("/me/profile", async (
            UpdateMyProfileRequest request,
            IUserService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.UpdateMyProfileAsync(request, cancellationToken)));

        group.MapGet("", async (IUserService service, CancellationToken cancellationToken) =>
            Results.Ok(await service.GetDirectoryAsync(cancellationToken)))
            .RequireAuthorization(AuthorizationPolicies.FrontDeskOrManager);

        group.MapPost("/staff", async (
            CreateStaffAccountRequest request,
            IUserService service,
            CancellationToken cancellationToken) =>
        {
            var created = await service.CreateStaffAccountAsync(request, cancellationToken);
            return Results.Created($"/api/users/{created.Id}", created);
        })
        .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
        .WithName("CreateStaffAccount")
        .WithSummary("Tạo tài khoản Lễ tân hoặc Huấn luyện viên không có mật khẩu mặc định")
        .Produces<UserProfileResponse>(StatusCodes.Status201Created)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status401Unauthorized)
        .ProducesProblem(StatusCodes.Status403Forbidden)
        .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapGet("/{userId:guid}", async (
            Guid userId,
            IUserService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.GetUserAsync(userId, cancellationToken)));

        group.MapPut("/{userId:guid}/profile", async (
            Guid userId,
            UpdateMyProfileRequest request,
            IUserService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.UpdateManagedUserProfileAsync(userId, request, cancellationToken)))
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
            .WithName("UpdateManagedUserProfile")
            .WithSummary("Cập nhật hồ sơ người dùng hoặc huấn luyện viên; chỉ Center Manager")
            .Produces<UserProfileResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapDelete("/{userId:guid}", async (
            Guid userId,
            IUserService service,
            CancellationToken cancellationToken) =>
        {
            await service.DeactivateUserAsync(userId, cancellationToken);
            return Results.NoContent();
        })
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
            .WithName("DeactivateUser")
            .WithSummary("Xóa mềm tài khoản bằng cách vô hiệu hóa, giữ dữ liệu nghiệp vụ và audit")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPut("/{userId:guid}/role", async (
            Guid userId,
            UpdateUserRoleRequest request,
            IUserService service,
            CancellationToken cancellationToken) =>
        {
            await service.UpdateRoleAsync(userId, request, cancellationToken);
            return Results.NoContent();
        }).RequireAuthorization(AuthorizationPolicies.CenterManagerOnly);

        group.MapPut("/{userId:guid}/status", async (
            Guid userId,
            UpdateUserStatusRequest request,
            IUserService service,
            CancellationToken cancellationToken) =>
        {
            await service.UpdateStatusAsync(userId, request, cancellationToken);
            return Results.NoContent();
        }).RequireAuthorization(AuthorizationPolicies.CenterManagerOnly);

        return app;
    }
}
