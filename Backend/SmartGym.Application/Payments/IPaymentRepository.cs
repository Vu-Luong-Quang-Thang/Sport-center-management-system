using SmartGym.Application.Common.Models;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Payments;

public interface IPaymentRepository
{
    Task<Subscription?> GetSubscriptionAsync(Guid subscriptionId, CancellationToken cancellationToken);
    Task<Invoice?> GetByIdAsync(Guid invoiceId, CancellationToken cancellationToken);
    Task<Invoice?> GetActiveBySubscriptionAsync(Guid subscriptionId, CancellationToken cancellationToken);
    Task<IReadOnlyList<InvoiceItem>> GetByUserAsync(Guid userId, CancellationToken cancellationToken);
    Task<PagedResult<InvoiceItem>> ListAsync(InvoiceListQuery query, DateTime? fromUtc, DateTime? toUtc, CancellationToken cancellationToken);
    Task<IReadOnlyList<PendingSubscriptionItem>> GetPendingSubscriptionsAsync(Guid? userId, CancellationToken cancellationToken);
    Task<InvoiceReceiptData?> GetReceiptAsync(Guid invoiceId, CancellationToken cancellationToken);
    Task AddAsync(Invoice invoice, InvoiceLineItem lineItem, AuditLog auditLog, CancellationToken cancellationToken);
    Task<Invoice> CollectAndActivateAsync(
        Guid invoiceId,
        string paymentMethod,
        Guid? collectorId,
        string? note,
        string? gatewayReference,
        DateTime utcNow,
        CancellationToken cancellationToken);
    Task<Invoice> CancelAsync(
        Guid invoiceId,
        Guid actorId,
        string? reason,
        CancellationToken cancellationToken);
}
