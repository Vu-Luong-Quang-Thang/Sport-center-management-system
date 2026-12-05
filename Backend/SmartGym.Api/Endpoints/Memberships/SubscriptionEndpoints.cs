using Microsoft.AspNetCore.Authorization;
using SmartGym.Application.Memberships;

namespace SmartGym.Api.Endpoints.Memberships;

public static class SubscriptionEndpoints
{
    public static IEndpointRouteBuilder MapSubscriptionEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/subscriptions").WithTags("Subscriptions").RequireAuthorization();

        group.MapGet("/me", async (ISubscriptionService service, CancellationToken cancellationToken) =>
            Results.Ok(await service.GetMySubscriptionsAsync(cancellationToken)));

        group.MapPost("", async (
            SubscriptionWriteRequest request,
            ISubscriptionService service,
            CancellationToken cancellationToken) =>
        {
            var created = await service.SubscribeAsync(request, cancellationToken);
            return Results.Created($"/api/subscriptions/{created.Id}", created);
        });

        group.MapPost("/{subscriptionId:guid}/renew", async (
            Guid subscriptionId,
            SubscriptionRenewalRequest request,
            ISubscriptionService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.RenewAsync(subscriptionId, request, cancellationToken)));

        group.MapDelete("/{subscriptionId:guid}", async (
            Guid subscriptionId,
            ISubscriptionService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.CancelAsync(subscriptionId, cancellationToken)));

        return app;
    }
}
