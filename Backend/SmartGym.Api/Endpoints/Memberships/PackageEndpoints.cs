using Microsoft.AspNetCore.Authorization;
using SmartGym.Api.Security;
using SmartGym.Application.Memberships;

namespace SmartGym.Api.Endpoints.Memberships;

public static class PackageEndpoints
{
    public static IEndpointRouteBuilder MapPackageEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/packages").WithTags("Packages");

        group.MapGet("", async (IPackageService service, CancellationToken cancellationToken) =>
            Results.Ok(await service.GetPackagesAsync(cancellationToken)));

        group.MapGet("/{id}", async (string id, IPackageService service, CancellationToken cancellationToken) =>
            Results.Ok(await service.GetPackageAsync(id, cancellationToken)));

        group.MapPost("", async (
            PackageWriteRequest request,
            IPackageService service,
            CancellationToken cancellationToken) =>
        {
            var package = await service.CreatePackageAsync(request, cancellationToken);
            return Results.Created($"/api/packages/{package.Id}", package);
        }).RequireAuthorization(AuthorizationPolicies.CenterManagerOnly);

        group.MapPut("/{id}", async (
            string id,
            PackageWriteRequest request,
            IPackageService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.UpdatePackageAsync(id, request, cancellationToken)))
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly);

        group.MapPost("/{id}/suspend", async (
            string id,
            IPackageService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.SuspendPackageAsync(id, cancellationToken)))
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly);

        group.MapPost("/{id}/reactivate", async (
            string id,
            IPackageService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.ReactivatePackageAsync(id, cancellationToken)))
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly);

        group.MapDelete("/{id}", async (
            string id,
            IPackageService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.DeletePackageAsync(id, cancellationToken)))
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly);

        return app;
    }
}
