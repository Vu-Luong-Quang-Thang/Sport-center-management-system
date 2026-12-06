using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Catalog;

public sealed class CoachSportConfiguration : IEntityTypeConfiguration<CoachSport>
{
    public void Configure(EntityTypeBuilder<CoachSport> builder)
    {
        builder.ToTable("coach_sports");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id")
            .HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.CoachId).HasColumnName("coach_id");
        builder.Property(x => x.SportId).HasColumnName("sport_id");

        builder.HasIndex(x => new { x.CoachId, x.SportId }).IsUnique();
        builder.HasIndex(x => x.SportId);

        builder.HasOne(x => x.Coach)
            .WithMany()
            .HasForeignKey(x => x.CoachId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Sport)
            .WithMany(x => x.CoachSports)
            .HasForeignKey(x => x.SportId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
