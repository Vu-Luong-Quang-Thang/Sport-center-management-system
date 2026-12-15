using Microsoft.AspNetCore.Authorization;
using SmartGym.Api.Security;
using SmartGym.Application.Memberships;

namespace SmartGym.Api.Endpoints.Memberships;

public static class SubscriptionEndpoints
{
    public static IEndpointRouteBuilder MapSubscriptionEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/subscriptions").WithTags("Subscriptions").RequireAuthorization();

        group.MapGet("/me", async (ISubscriptionService service, CancellationToken cancellationToken) =>
            Results.Ok(await service.GetMySubscriptionsAsync(cancellationToken)));

        group.MapGet("/user/{userId:guid}", async (Guid userId, ISubscriptionService service, CancellationToken cancellationToken) =>
            Results.Ok(await service.GetByUserAsync(userId, cancellationToken)))
            .RequireAuthorization(AuthorizationPolicies.FrontDeskOrManager)
            .WithName("GetSubscriptionsByUser")
            .WithSummary("Lấy danh sách gói tập của một hội viên (Lễ tân / Quản lý)");

        group.MapPost("", async (
            SubscriptionWriteRequest request,
            ISubscriptionService service,
            CancellationToken cancellationToken) =>
        {
            var created = await service.SubscribeAsync(request, cancellationToken);
            return Results.Created($"/api/subscriptions/{created.Id}", created);
        }).RequireAuthorization(AuthorizationPolicies.MemberOnly)
            .WithName("SubscribeToPackage")
            .WithSummary("Đăng ký gói cho tài khoản hội viên")
            .Produces<SubscriptionResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/{subscriptionId:guid}/renew", async (
            Guid subscriptionId,
            SubscriptionRenewalRequest request,
            ISubscriptionService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.RenewAsync(subscriptionId, request, cancellationToken)));

        group.MapPost("/{subscriptionId:guid}/upgrade", async (
            Guid subscriptionId,
            SubscriptionUpgradeRequest request,
            ISubscriptionService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.UpgradeAsync(subscriptionId, request, cancellationToken)))
            .WithName("UpgradeSubscription")
            .WithSummary("Nâng cấp subscription còn hiệu lực và tính khấu trừ theo thời gian còn lại")
            .Produces<SubscriptionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/{subscriptionId:guid}/upgrade/preview", async (
            Guid subscriptionId,
            SubscriptionUpgradeRequest request,
            ISubscriptionService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.PreviewUpgradeAsync(subscriptionId, request, cancellationToken)))
            .WithName("PreviewSubscriptionUpgrade")
            .WithSummary("Xem giá gói nâng cấp, phần giá trị còn lại được khấu trừ và số tiền cần trả; không tạo subscription")
            .Produces<SubscriptionUpgradeQuoteResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/{subscriptionId:guid}/suspend", async (
            Guid subscriptionId,
            ISubscriptionService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.SuspendAsync(subscriptionId, cancellationToken)))
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
            .WithName("SuspendSubscription")
            .WithSummary("Tạm ngưng subscription còn hiệu lực; chỉ quản lý trung tâm")
            .Produces<SubscriptionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/{subscriptionId:guid}/reactivate", async (
            Guid subscriptionId,
            ISubscriptionService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.ReactivateAsync(subscriptionId, cancellationToken)))
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
            .WithName("ReactivateSubscription")
            .WithSummary("Kích hoạt lại subscription đang tạm ngưng và còn hạn; chỉ quản lý trung tâm")
            .Produces<SubscriptionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapDelete("/{subscriptionId:guid}", async (
            Guid subscriptionId,
            ISubscriptionService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.CancelAsync(subscriptionId, cancellationToken)))
            .WithName("CancelSubscription")
            .WithSummary("Hủy subscription đang hiệu lực; thao tác lặp lại an toàn")
            .Produces<SubscriptionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        return app;
    }
}
