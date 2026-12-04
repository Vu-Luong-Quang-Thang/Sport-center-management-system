using Microsoft.AspNetCore.Authorization;
using SmartGym.Application.Users;
using SmartGym.Domain.Constants;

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
            .RequireAuthorization(policy => policy.RequireRole(RoleNames.CenterManager, RoleNames.Receptionist));

        group.MapGet("/{userId:guid}", async (
            Guid userId,
            IUserService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.GetUserAsync(userId, cancellationToken)));

        group.MapPut("/{userId:guid}/role", async (
            Guid userId,
            UpdateUserRoleRequest request,
            IUserService service,
            CancellationToken cancellationToken) =>
        {
            await service.UpdateRoleAsync(userId, request, cancellationToken);
            return Results.NoContent();
        }).RequireAuthorization(policy => policy.RequireRole(RoleNames.CenterManager));

        group.MapPut("/{userId:guid}/status", async (
            Guid userId,
            UpdateUserStatusRequest request,
            IUserService service,
            CancellationToken cancellationToken) =>
        {
            await service.UpdateStatusAsync(userId, request, cancellationToken);
            return Results.NoContent();
        }).RequireAuthorization(policy => policy.RequireRole(RoleNames.CenterManager));

        return app;
    }
}
