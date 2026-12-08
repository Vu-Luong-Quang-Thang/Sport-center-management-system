using SmartGym.Domain.Common;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Tests.Payments;

public sealed class InvoiceDomainTests
{
    [Fact]
    public void MarkCompleted_is_idempotent()
    {
        var invoice = new Invoice(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 500_000m, DateTime.UtcNow);
        var collector = Guid.NewGuid();
        invoice.MarkCompleted(PaymentMethods.Cash, collector, DateTime.UtcNow, null);
        invoice.MarkCompleted(PaymentMethods.Cash, collector, DateTime.UtcNow.AddMinutes(1), "ignored");
        Assert.Equal(InvoiceStatuses.Completed, invoice.Status);
        Assert.Equal(collector, invoice.CollectedByUserId);
    }

    [Fact]
    public void Cancel_rejects_completed_invoice_with_domain_exception()
    {
        var invoice = new Invoice(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 100_000m, DateTime.UtcNow);
        invoice.MarkCompleted(PaymentMethods.BankTransfer, Guid.NewGuid(), DateTime.UtcNow, null, "VNP-1");
        Assert.Throws<DomainException>(() => invoice.Cancel("mistake"));
    }

    [Fact]
    public void MarkCompleted_rejects_cancelled_invoice_with_domain_exception()
    {
        var invoice = new Invoice(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 100_000m, DateTime.UtcNow);
        invoice.Cancel("customer cancelled");
        Assert.Throws<DomainException>(() => invoice.MarkCompleted(PaymentMethods.Cash, Guid.NewGuid(), DateTime.UtcNow, null));
    }
}
