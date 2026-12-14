using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Memberships;

public sealed class PackageConfiguration : IEntityTypeConfiguration<Package>
{
    public void Configure(EntityTypeBuilder<Package> builder)
    {
        builder.ToTable("packages");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id").HasMaxLength(100).IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").IsRequired();
        builder.Property(x => x.Tagline).HasColumnName("tagline");
        builder.Property(x => x.PackageType).HasColumnName("package_type").HasMaxLength(30).IsRequired();
        builder.Property(x => x.MonthlyPrice).HasColumnName("monthly_price").HasPrecision(12, 2);
        builder.Property(x => x.YearlyPrice).HasColumnName("yearly_price").HasPrecision(12, 2);
        builder.Property(x => x.Description).HasColumnName("description");
        builder.Property(x => x.Status).HasColumnName("status").HasDefaultValue(true);
        builder.Property(x => x.CatalogJson).HasColumnName("catalog_json").HasColumnType("jsonb");
        builder.Property(x => x.TierRank).HasColumnName("tier_rank").HasDefaultValue(1).IsRequired();
        builder.Property(x => x.FacilityScope).HasColumnName("facility_scope").HasMaxLength(30).HasDefaultValue(PackageFacilityScopes.AllFacilities).IsRequired();
        builder.Property(x => x.ClassDiscountPct).HasColumnName("class_discount_pct").HasPrecision(5, 2).HasDefaultValue(0m).IsRequired();

        builder.HasMany(x => x.Features).WithOne(x => x.Package)
            .HasForeignKey(x => x.PackageId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.Benefits).WithOne(x => x.Package)
            .HasForeignKey(x => x.PackageId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.Sports).WithOne(x => x.Package)
            .HasForeignKey(x => x.PackageId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.Subscriptions).WithOne(x => x.Package)
            .HasForeignKey(x => x.PackageId).OnDelete(DeleteBehavior.Restrict);
    }
}
