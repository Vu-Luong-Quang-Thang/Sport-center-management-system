namespace SmartGym.Application.Memberships;

public interface ISubscriptionService
{
    Task<IReadOnlyList<SubscriptionResponse>> GetMySubscriptionsAsync(CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> SubscribeAsync(SubscriptionWriteRequest request, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> RenewAsync(Guid subscriptionId, SubscriptionRenewalRequest request, CancellationToken cancellationToken = default);
    Task<SubscriptionResponse> CancelAsync(Guid subscriptionId, CancellationToken cancellationToken = default);
}
