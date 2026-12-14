namespace SmartGym.Application.Memberships;

public interface ISubscriptionService
{
    Task<IReadOnlyList<SubscriptionResponse>> GetMySubscriptionsAsync(CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> SubscribeAsync(SubscriptionWriteRequest request, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> RenewAsync(Guid subscriptionId, SubscriptionRenewalRequest request, CancellationToken cancellationToken = default);
    Task<UpgradePreviewResponse> PreviewUpgradeAsync(Guid subscriptionId, UpgradePreviewRequest request, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> UpgradeAsync(Guid subscriptionId, UpgradeSubscriptionRequest request, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> CancelAsync(Guid subscriptionId, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> SuspendAsync(Guid subscriptionId, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> ReactivateAsync(Guid subscriptionId, CancellationToken cancellationToken = default);
}
