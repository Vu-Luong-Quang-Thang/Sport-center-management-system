using SmartGym.Application.Memberships;
using SmartGym.Domain.Constants;

namespace SmartGym.Api.Endpoints.Reception;

public static class FrontDeskRegistrationEndpoints
{
    public static IEndpointRouteBuilder MapFrontDeskRegistrationEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/reception/members", async (
            FrontDeskRegistrationRequest request,
            IFrontDeskRegistrationService service,
            CancellationToken cancellationToken) =>
        {
            var result = await service.RegisterAsync(request, cancellationToken);
            return Results.Created($"/api/users/{result.UserId}", result);
        })
        .WithTags("Reception")
        .RequireAuthorization(policy => policy.RequireRole(RoleNames.Receptionist, RoleNames.CenterManager));

        return app;
    }
}
