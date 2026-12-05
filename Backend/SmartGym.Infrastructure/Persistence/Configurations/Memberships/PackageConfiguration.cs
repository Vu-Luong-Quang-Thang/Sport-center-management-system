using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Memberships;

public sealed class PackageConfiguration : IEntityTypeConfiguration<Package>
{
    public void Configure(EntityTypeBuilder<Package> builder)
    {
        builder.ToTable("packages");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id").HasMaxLength(100).IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(150).IsRequired();
        builder.Property(x => x.Tagline).HasColumnName("tagline").HasMaxLength(250);
        builder.Property(x => x.PackageType).HasColumnName("package_type").HasMaxLength(30).IsRequired();
        builder.Property(x => x.MonthlyPrice).HasColumnName("monthly_price").HasPrecision(12, 2);
        builder.Property(x => x.YearlyPrice).HasColumnName("yearly_price").HasPrecision(12, 2);
        builder.Property(x => x.Description).HasColumnName("description");
        builder.Property(x => x.Status).HasColumnName("status").HasDefaultValue(true);
        builder.Property(x => x.CatalogJson).HasColumnName("catalog_json").HasColumnType("jsonb");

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
