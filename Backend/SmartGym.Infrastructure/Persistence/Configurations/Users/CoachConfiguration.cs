using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Users;

public sealed class CoachConfiguration : IEntityTypeConfiguration<Coach>
{
    public void Configure(EntityTypeBuilder<Coach> builder)
    {
        builder.ToTable("coaches");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.UserId).HasColumnName("user_id");
        builder.Property(x => x.FacilityId).HasColumnName("facility_id");
        builder.Property(x => x.Specialty).HasColumnName("specialty");
        builder.Property(x => x.Bio).HasColumnName("bio");
        builder.Property(x => x.ExperienceYears).HasColumnName("experience_years").HasDefaultValue(0);
        builder.Property(x => x.Rating).HasColumnName("rating").HasDefaultValue(0m);
        builder.Property(x => x.Status).HasColumnName("status").HasDefaultValue(true);

        builder.HasIndex(x => x.UserId).IsUnique();
        builder.HasIndex(x => x.FacilityId);
        builder.HasOne(x => x.User)
            .WithOne(x => x.Coach)
            .HasForeignKey<Coach>(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Facility)
            .WithMany(f => f.Coaches)
            .HasForeignKey(x => x.FacilityId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
