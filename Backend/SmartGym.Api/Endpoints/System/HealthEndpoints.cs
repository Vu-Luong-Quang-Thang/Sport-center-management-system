using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Api.Endpoints.System;

public static class HealthEndpoints
{
    public static IEndpointRouteBuilder MapHealthEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/health", () => Results.Ok(new
        {
            status = "healthy",
            service = "SmartGym.Api",
            timestampUtc = DateTime.UtcNow
        }))
        .WithTags("System")
        .AllowAnonymous();

        app.MapGet("/api/health/db", async (SmartGymDbContext dbContext, CancellationToken cancellationToken) =>
        {
            var canConnect = await dbContext.Database.CanConnectAsync(cancellationToken);
            return canConnect
                ? Results.Ok(new { status = "healthy", database = "connected" })
                : Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
        })
        .WithTags("System")
        .AllowAnonymous();

        return app;
    }
}
