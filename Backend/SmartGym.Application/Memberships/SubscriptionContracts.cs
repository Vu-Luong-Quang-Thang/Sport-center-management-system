namespace SmartGym.Application.Memberships;

public sealed record SubscriptionWriteRequest(string PackageId, string BillingPeriod, string PaymentMethod = "cash", int Quantity = 1);
public sealed record SubscriptionRenewalRequest(string BillingPeriod, string PaymentMethod = "cash", int Quantity = 1);

public sealed record UpgradePreviewRequest(string TargetPackageId, string BillingPeriod, int Quantity = 1);

public sealed record UpgradePreviewResponse(
    Guid CurrentSubscriptionId,
    string CurrentPackageName,
    string TargetPackageId,
    string TargetPackageName,
    string BillingPeriod,
    int Quantity,
    int TotalDays,
    int UsedDays,
    int RemainingDays,
    decimal OriginalAmount,
    decimal UsedValue,
    decimal CreditApplied,
    decimal TargetGrossAmount,
    decimal TargetDiscountAmount,
    decimal TargetNetAmount,
    decimal AmountDue,
    DateTime NewStartDate,
    DateTime NewEndDate);

public sealed record UpgradeSubscriptionRequest(
    string TargetPackageId,
    string BillingPeriod,
    int Quantity = 1,
    string PaymentMethod = "cash");

public sealed record SubscriptionResponse(
    Guid Id,
    Guid UserId,
    string? PackageId,
    string? PackageName,
    string? BillingPeriod,
    decimal TotalAmount,
    string? PaymentMethod,
    string PaymentStatus,
    DateTime StartDate,
    DateTime EndDate,
    bool AutoRenew,
    bool IsActive,
    int Quantity = 1,
    string ChangeType = "new",
    decimal CreditApplied = 0m);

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
