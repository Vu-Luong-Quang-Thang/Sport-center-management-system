using SmartGym.Domain.Common;
using SmartGym.Domain.Constants;

namespace SmartGym.Domain.Entities;

public sealed class Invoice
{
    private Invoice() { }

    public Invoice(
        Guid id,
        Guid userId,
        Guid subscriptionId,
        decimal totalAmount,
        DateTime createdAtUtc,
        Guid? createdBy = null,
        Guid? facilityId = null,
        string invoiceType = InvoiceTypes.Membership)
    {
        if (userId == Guid.Empty)
            throw new DomainException("UserId không hợp lệ.");
        if (subscriptionId == Guid.Empty)
            throw new DomainException("SubscriptionId không hợp lệ.");
        if (totalAmount < 0)
            throw new DomainException("Tổng tiền hóa đơn không được âm.");
        var normalizedInvoiceType = InvoiceTypes.Normalize(invoiceType);
        if (!InvoiceTypes.IsSupported(normalizedInvoiceType))
            throw new DomainException("Loại hóa đơn không hợp lệ.");

        Id = id;
        UserId = userId;
        SubscriptionId = subscriptionId;
        CreatedBy = createdBy;
        FacilityId = facilityId;
        TotalAmount = totalAmount;
        InvoiceType = normalizedInvoiceType!;
        Status = InvoiceStatuses.Pending;
        CreatedAt = DateTime.SpecifyKind(createdAtUtc, DateTimeKind.Utc);
    }

    public Guid Id { get; private set; }
    // Legacy invoices may have no linked user (public.invoices.user_id is nullable).
    // Flow 3 subscription invoices still require a user through the constructor.
    public Guid? UserId { get; private set; }
    public Guid? SubscriptionId { get; private set; }
    public Guid? CreatedBy { get; private set; }
    public Guid? FacilityId { get; private set; }
    public decimal TotalAmount { get; private set; }
    public string InvoiceType { get; private set; } = InvoiceTypes.Membership;
    public string? PaymentMethod { get; private set; }
    public string Status { get; private set; } = InvoiceStatuses.Pending;
    public DateTime CreatedAt { get; private set; }
    public DateTime? PaidAt { get; private set; }
    public Guid? CollectedByUserId { get; private set; }
    public string? GatewayTransactionReference { get; private set; }
    public string? Note { get; private set; }

    public ICollection<InvoiceLineItem> Items { get; private set; } = new List<InvoiceLineItem>();

    public string InvoiceNumber => $"INV-{CreatedAt:yyyyMMdd}-{Id.ToString("N")[..8].ToUpperInvariant()}";

    public void MarkCompleted(
        string paymentMethod,
        Guid? collectorId,
        DateTime paidAtUtc,
        string? note,
        string? gatewayReference = null)
    {
        if (Status == InvoiceStatuses.Completed)
            return;

        if (Status != InvoiceStatuses.Pending)
            throw new DomainException("Chỉ hóa đơn đang chờ thanh toán mới có thể xác nhận thu tiền.");

        var normalizedMethod = paymentMethod?.Trim().ToLowerInvariant();
        if (!PaymentMethods.IsSupported(normalizedMethod))
            throw new DomainException("Phương thức thanh toán chỉ hỗ trợ 'cash' hoặc 'bank_transfer'.");

        PaymentMethod = normalizedMethod;
        CollectedByUserId = collectorId;
        GatewayTransactionReference = string.IsNullOrWhiteSpace(gatewayReference) ? null : gatewayReference.Trim();
        PaidAt = DateTime.SpecifyKind(paidAtUtc, DateTimeKind.Utc);
        Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        Status = InvoiceStatuses.Completed;
    }

    public void Cancel(string? reason = null)
    {
        if (Status == InvoiceStatuses.Cancelled)
            return;

        if (Status == InvoiceStatuses.Completed)
            throw new DomainException("Không thể hủy hóa đơn đã thanh toán thành công.");

        if (!string.IsNullOrWhiteSpace(reason))
            Note = reason.Trim();

        Status = InvoiceStatuses.Cancelled;
    }
}
