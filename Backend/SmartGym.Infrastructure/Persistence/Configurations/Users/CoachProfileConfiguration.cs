using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Users;

public sealed class CoachProfileConfiguration : IEntityTypeConfiguration<CoachProfile>
{
    public void Configure(EntityTypeBuilder<CoachProfile> builder)
    {
        builder.ToTable("coach_profiles");
        builder.HasKey(x => x.UserId);

        builder.Property(x => x.UserId).HasColumnName("user_id");
        builder.Property(x => x.Specialties).HasColumnName("specialties");
        builder.Property(x => x.Certifications).HasColumnName("certifications");
        builder.Property(x => x.ExperienceYears).HasColumnName("experience_years").HasDefaultValue(0);
        builder.Property(x => x.Bio).HasColumnName("bio");

        builder.HasOne(x => x.User)
            .WithOne(x => x.CoachProfile)
            .HasForeignKey<CoachProfile>(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
