using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Memberships;

public sealed class PackageFeatureConfiguration : IEntityTypeConfiguration<PackageFeature>
{
    public void Configure(EntityTypeBuilder<PackageFeature> builder)
    {
        builder.ToTable("package_features");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.PackageId).HasColumnName("package_id").HasMaxLength(100).IsRequired();
        builder.Property(x => x.FeatureText).HasColumnName("feature_text").IsRequired();
        builder.Property(x => x.IsHighlighted).HasColumnName("is_highlighted").HasDefaultValue(false);
        builder.HasIndex(x => x.PackageId);
    }
}
