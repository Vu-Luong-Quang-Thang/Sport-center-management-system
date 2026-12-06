namespace SmartGym.Domain.Entities;

/// <summary>Sport access granted by a subscription.</summary>
public sealed class SubscriptionSport
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid SubscriptionId { get; set; }
    public Guid SportId { get; set; }
    public Subscription Subscription { get; set; } = null!;
}
