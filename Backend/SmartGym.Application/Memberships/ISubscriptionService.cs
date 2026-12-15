namespace SmartGym.Application.Memberships;

public interface ISubscriptionService
{
    Task<IReadOnlyList<SubscriptionResponse>> GetMySubscriptionsAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SubscriptionResponse>> GetByUserAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> SubscribeAsync(SubscriptionWriteRequest request, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> RenewAsync(Guid subscriptionId, SubscriptionRenewalRequest request, CancellationToken cancellationToken = default);
    Task<SubscriptionUpgradeQuoteResponse> PreviewUpgradeAsync(Guid subscriptionId, SubscriptionUpgradeRequest request, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> UpgradeAsync(Guid subscriptionId, SubscriptionUpgradeRequest request, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> CancelAsync(Guid subscriptionId, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> SuspendAsync(Guid subscriptionId, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> ReactivateAsync(Guid subscriptionId, CancellationToken cancellationToken = default);
}
