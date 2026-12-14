using SmartGym.Domain.Common;

namespace SmartGym.Domain.Entities;

/// <summary>Mapped to public.invoice_items in the 29-table Supabase schema.</summary>
public sealed class InvoiceLineItem
{
    private InvoiceLineItem() { }

    public InvoiceLineItem(Guid id, Guid invoiceId, int quantity, decimal unitPrice, string? description = null)
    {
        if (invoiceId == Guid.Empty)
            throw new DomainException("InvoiceId không hợp lệ.");
        if (quantity <= 0)
            throw new DomainException("Số lượng dòng hóa đơn phải lớn hơn 0.");
        if (unitPrice < 0)
            throw new DomainException("Đơn giá dòng hóa đơn không được âm.");

        var normalizedDescription = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        if (normalizedDescription is { Length: > 300 })
            throw new DomainException("Mô tả dòng hóa đơn không được vượt quá 300 ký tự.");

        Id = id;
        InvoiceId = invoiceId;
        Quantity = quantity;
        UnitPrice = unitPrice;
        Description = normalizedDescription;
    }

    public Guid Id { get; private set; }
    public Guid InvoiceId { get; private set; }
    public int Quantity { get; private set; } = 1;
    public decimal UnitPrice { get; private set; }
    public string? Description { get; private set; }

    public Invoice? Invoice { get; private set; }
}

