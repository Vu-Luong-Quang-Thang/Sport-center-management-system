using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Memberships;

public sealed class SubscriptionConfiguration : IEntityTypeConfiguration<Subscription>
{
    public void Configure(EntityTypeBuilder<Subscription> builder)
    {
        builder.ToTable("subscriptions");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.PackageId).HasColumnName("package_id").HasMaxLength(100);
        builder.Property(x => x.SportId).HasColumnName("sport_id");
        builder.Property(x => x.FacilityId).HasColumnName("facility_id");
        builder.Property(x => x.BillingPeriod).HasColumnName("billing_period").HasMaxLength(20);
        builder.Property(x => x.DurationMonths).HasColumnName("duration_months");
        builder.Property(x => x.TotalAmount).HasColumnName("total_amount").HasPrecision(12, 2);
        builder.Property(x => x.DiscountPct).HasColumnName("discount_pct").HasPrecision(6, 2);
        builder.Property(x => x.DiscountAmount).HasColumnName("discount_amount").HasPrecision(12, 2);
        builder.Property(x => x.PackageSnapshotJson).HasColumnName("package_snapshot_json").HasColumnType("jsonb");
        builder.Property(x => x.PaymentMethod).HasColumnName("payment_method").HasMaxLength(30);
        builder.Property(x => x.PaymentStatus).HasColumnName("payment_status").HasMaxLength(30).HasDefaultValue("pending");
        builder.Property(x => x.StartDate).HasColumnName("start_date").HasColumnType("date");
        builder.Property(x => x.EndDate).HasColumnName("end_date").HasColumnType("date");
        builder.Property(x => x.AutoRenew).HasColumnName("auto_renew").HasDefaultValue(false);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").HasDefaultValueSql("now()");
        builder.Property(x => x.PaidAt).HasColumnName("paid_at").HasColumnType("timestamptz");

        builder.HasIndex(x => new { x.UserId, x.EndDate });
        builder.HasIndex(x => x.PackageId);
        builder.HasOne(x => x.User).WithMany(x => x.Subscriptions)
            .HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        builder.HasMany(x => x.Sports).WithOne(x => x.Subscription)
            .HasForeignKey(x => x.SubscriptionId).OnDelete(DeleteBehavior.Cascade);
    }
}
