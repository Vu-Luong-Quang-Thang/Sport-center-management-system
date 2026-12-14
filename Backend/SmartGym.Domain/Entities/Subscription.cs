using SmartGym.Domain.Constants;

namespace SmartGym.Domain.Entities;

/// <summary>Subscription to a package, mapped to public.subscriptions.</summary>
public sealed class Subscription
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public string? PackageId { get; set; }
    public Guid? SportId { get; set; }
    public Guid? FacilityId { get; set; }
    public string? BillingPeriod { get; set; }
    public int? DurationMonths { get; set; }
    public int Quantity { get; set; } = 1;
    public string ChangeType { get; set; } = SubscriptionChangeTypes.New;
    public Guid? PreviousSubscriptionId { get; set; }
    public decimal CreditApplied { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal DiscountPct { get; set; }
    public decimal DiscountAmount { get; set; }
    public string? PackageSnapshotJson { get; set; }
    public string? PaymentMethod { get; set; }
    public string PaymentStatus { get; set; } = "pending";
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public bool AutoRenew { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? PaidAt { get; set; }

    public User? User { get; set; }
    public Package? Package { get; set; }
    public Subscription? PreviousSubscription { get; set; }
    public ICollection<SubscriptionSport> Sports { get; set; } = new List<SubscriptionSport>();
}
