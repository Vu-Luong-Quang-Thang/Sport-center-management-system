using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Memberships;

public sealed class MembershipBenefitConfiguration : IEntityTypeConfiguration<MembershipBenefit>
{
    public void Configure(EntityTypeBuilder<MembershipBenefit> builder)
    {
        builder.ToTable("membership_benefits");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.PackageId).HasColumnName("package_id").HasMaxLength(100).IsRequired();
        builder.Property(x => x.BenefitType).HasColumnName("benefit_type").HasMaxLength(80).IsRequired();
        builder.Property(x => x.Description).HasColumnName("description").IsRequired();
        builder.HasIndex(x => x.PackageId);
    }
}
