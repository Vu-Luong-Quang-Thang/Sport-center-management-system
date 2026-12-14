using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Catalog;

public sealed class FacilitySportConfiguration : IEntityTypeConfiguration<FacilitySport>
{
    public void Configure(EntityTypeBuilder<FacilitySport> builder)
    {
        builder.ToTable("facility_sports");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id")
            .HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.FacilityId)
            .HasColumnName("facility_id")
            .IsRequired();

        builder.Property(x => x.SportId)
            .HasColumnName("sport_id")
            .IsRequired();

        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasDefaultValue(true);

        builder.Property(x => x.CreatedAt)
            .HasColumnName("created_at")
            .HasColumnType("timestamptz")
            .HasDefaultValueSql("now()");

        builder.HasIndex(x => new { x.FacilityId, x.SportId }).IsUnique();
        builder.HasIndex(x => x.SportId);

        builder.HasOne(x => x.Facility)
            .WithMany(f => f.FacilitySports)
            .HasForeignKey(x => x.FacilityId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Sport)
            .WithMany(s => s.FacilitySports)
            .HasForeignKey(x => x.SportId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
