using SmartGym.Application.Common.Models;

namespace SmartGym.Application.Payments;

public sealed record CreateInvoiceRequest(Guid SubscriptionId);
public sealed record CollectInvoiceRequest(string PaymentMethod, string? Note);
public sealed record CancelInvoiceRequest(string? Reason);

public sealed record InvoiceListQuery(
    string? Status = null,
    Guid? UserId = null,
    DateTime? From = null,
    DateTime? To = null,
    int Page = 1,
    int PageSize = 20);

public sealed record InvoiceItem(
    Guid Id,
    string InvoiceNumber,
    Guid? UserId,
    Guid? SubscriptionId,
    decimal TotalAmount,
    string Status,
    string? PaymentMethod,
    DateTime CreatedAt,
    DateTime? PaidAt,
    Guid? CollectedByUserId,
    string? GatewayTransactionReference,
    string? Note,
    string? MemberName = null,
    string? MemberCode = null,
    string? PackageName = null,
    string InvoiceType = "membership");

public sealed record PendingSubscriptionItem(
    Guid SubscriptionId,
    Guid UserId,
    string MemberName,
    string? MemberCode,
    string? PackageId,
    string? PackageName,
    string? BillingPeriod,
    decimal TotalAmount,
    string? PreferredPaymentMethod,
    DateTime StartDate,
    DateTime EndDate,
    DateTime CreatedAt,
    Guid? ExistingInvoiceId,
    string? ExistingInvoiceStatus);

public sealed record InvoiceReceiptData(
    Guid Id,
    string InvoiceNumber,
    string MemberName,
    string? MemberCode,
    string? PackageName,
    string? BillingPeriod,
    DateTime? StartDate,
    DateTime? EndDate,
    decimal TotalAmount,
    string Status,
    string? PaymentMethod,
    DateTime CreatedAtUtc,
    DateTime? PaidAtUtc,
    string? CollectorName,
    string? GatewayTransactionReference,
    string? Note,
    IReadOnlyList<InvoiceLineItemResponse>? Items = null);

public sealed record InvoiceLineItemResponse(Guid Id, string? Description, int Quantity, decimal UnitPrice, decimal LineTotal);

public interface IPaymentService
{
    Task<InvoiceItem> CreateForSubscriptionAsync(Guid subscriptionId, CancellationToken cancellationToken = default);
    Task<InvoiceItem> CollectAsync(Guid invoiceId, string paymentMethod, string? note, CancellationToken cancellationToken = default);
    Task<InvoiceItem> ConfirmOnlineAsync(Guid invoiceId, decimal gatewayAmount, string paymentMethod, string gatewayReference, DateTime paidAtUtc, CancellationToken cancellationToken = default);
    Task<InvoiceItem> CancelAsync(Guid invoiceId, string? reason, CancellationToken cancellationToken = default);
    Task<InvoiceItem?> GetAsync(Guid invoiceId, CancellationToken cancellationToken = default);
    Task<InvoiceReceiptData?> GetReceiptAsync(Guid invoiceId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<InvoiceItem>> GetForUserAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<PagedResult<InvoiceItem>> ListAsync(InvoiceListQuery query, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PendingSubscriptionItem>> GetPendingSubscriptionsAsync(Guid? userId = null, CancellationToken cancellationToken = default);
}
