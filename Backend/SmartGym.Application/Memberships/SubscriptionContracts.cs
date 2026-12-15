namespace SmartGym.Application.Memberships;

public sealed record SubscriptionWriteRequest(string PackageId, string BillingPeriod, string PaymentMethod = "cash", int Quantity = 1);
public sealed record SubscriptionRenewalRequest(string BillingPeriod, string PaymentMethod = "cash", int Quantity = 1);
public sealed record SubscriptionUpgradeRequest(string PackageId, string BillingPeriod, string PaymentMethod = "cash", int Quantity = 1);
public sealed record SubscriptionUpgradeQuoteResponse(
    Guid SubscriptionId,
    string PackageId,
    string PackageName,
    string BillingPeriod,
    int Quantity,
    decimal NewPackagePrice,
    decimal CreditApplied,
    decimal AmountDue,
    DateTime StartDate,
    DateTime EndDate,
    decimal OriginalAmount = 0m,
    int TotalDays = 0,
    int UsedDays = 0,
    int RemainingDays = 0,
    decimal UsedValue = 0m,
    decimal GrossPackagePrice = 0m,
    decimal DiscountPct = 0m,
    decimal DiscountAmount = 0m);

public sealed record SubscriptionResponse(
    Guid Id,
    Guid UserId,
    string? PackageId,
    string? PackageName,
    string? BillingPeriod,
    decimal TotalAmount,
    int Quantity,
    string ChangeType,
    decimal CreditApplied,
    string? PaymentMethod,
    string PaymentStatus,
    DateTime StartDate,
    DateTime EndDate,
    bool AutoRenew,
    bool IsActive);

public sealed class FrontDeskRegistrationRequest
{
    public string? FullName { get; init; }
    public string? Email { get; init; }
    public string? PhoneNumber { get; init; }
    public DateTime? DateOfBirth { get; init; }
    public string? Gender { get; init; }
    public string? EmergencyContact { get; init; }
    public string? Address { get; init; }
    public string? PackageId { get; init; }
    public string? BillingPeriod { get; init; }
    public int Quantity { get; init; } = 1;
    public string PaymentMethod { get; init; } = "cash";
}

public sealed record FrontDeskRegistrationResponse(Guid UserId, string MemberCode, string FullName, SubscriptionResponse Subscription);
