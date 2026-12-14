using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Payments;

public sealed class InvoiceConfiguration : IEntityTypeConfiguration<Invoice>
{
    public void Configure(EntityTypeBuilder<Invoice> builder)
    {
        builder.ToTable("invoices");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired(false);
        builder.Property(x => x.SubscriptionId).HasColumnName("subscription_id");
        builder.Property(x => x.CreatedBy).HasColumnName("created_by");
        builder.Property(x => x.FacilityId).HasColumnName("facility_id");
        builder.Property(x => x.TotalAmount).HasColumnName("total_amount").HasPrecision(14, 2).IsRequired();
        builder.Property(x => x.InvoiceType).HasColumnName("invoice_type").HasMaxLength(30).HasDefaultValue(InvoiceTypes.Membership).IsRequired();
        builder.Property(x => x.PaymentMethod).HasColumnName("payment_method").HasMaxLength(50);
        builder.Property(x => x.Status).HasColumnName("payment_status").HasMaxLength(50).HasDefaultValue("pending").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").HasDefaultValueSql("now()");
        builder.Property(x => x.PaidAt).HasColumnName("paid_at").HasColumnType("timestamptz");
        builder.Property(x => x.CollectedByUserId).HasColumnName("collected_by_user_id");
        builder.Property(x => x.GatewayTransactionReference).HasColumnName("gateway_transaction_reference").HasMaxLength(150);
        builder.Property(x => x.Note).HasColumnName("note").HasMaxLength(500);

        builder.Ignore(x => x.InvoiceNumber);

        builder.HasMany(x => x.Items)
            .WithOne(x => x.Invoice)
            .HasForeignKey(x => x.InvoiceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => x.SubscriptionId)
            .IsUnique()
            .HasFilter("subscription_id IS NOT NULL AND payment_status IN ('pending', 'completed')");

        builder.HasIndex(x => new { x.Status, x.PaidAt });
        builder.HasIndex(x => x.InvoiceType);

        builder.HasIndex(x => x.GatewayTransactionReference)
            .IsUnique()
            .HasFilter("gateway_transaction_reference IS NOT NULL");
    }
}
