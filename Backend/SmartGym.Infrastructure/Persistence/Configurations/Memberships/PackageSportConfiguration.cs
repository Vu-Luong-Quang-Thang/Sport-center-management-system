using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Memberships;

public sealed class PackageSportConfiguration : IEntityTypeConfiguration<PackageSport>
{
    public void Configure(EntityTypeBuilder<PackageSport> builder)
    {
        builder.ToTable("package_sports");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.PackageId).HasColumnName("package_id").HasMaxLength(100);
        builder.Property(x => x.SportId).HasColumnName("sport_id");
        builder.HasIndex(x => new { x.PackageId, x.SportId }).IsUnique();
        builder.HasIndex(x => x.SportId);
    }
}
