using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Identity;

public sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("users");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id")
            .HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.RoleId)
            .HasColumnName("role_id");

        builder.Property(x => x.FullName)
            .HasColumnName("full_name")
            .IsRequired();

        builder.Property(x => x.PhoneNumber)
            .HasColumnName("phone_number")
            .HasMaxLength(50);

        builder.Property(x => x.Email)
            .HasColumnName("email")
            .HasMaxLength(255);

        builder.Property(x => x.PasswordHash)
            .HasColumnName("password_hash");

        builder.Property(x => x.AvatarUrl)
            .HasColumnName("avatar_url");

        builder.Property(x => x.DateOfBirth)
            .HasColumnName("date_of_birth")
            .HasColumnType("date");

        builder.Property(x => x.Gender)
            .HasColumnName("gender")
            .HasMaxLength(30);

        builder.Property(x => x.EmergencyContact)
            .HasColumnName("emergency_contact");

        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasDefaultValue(true);

        builder.Property(x => x.CreatedAt)
            .HasColumnName("created_at")
            .HasColumnType("timestamptz")
            .HasDefaultValueSql("now()");

        builder.Property(x => x.MemberCode)
            .HasColumnName("member_code")
            .HasMaxLength(50);

        builder.Property(x => x.TrainingGoal)
            .HasColumnName("training_goal");

        builder.Property(x => x.TrainingLevel)
            .HasColumnName("training_level")
            .HasMaxLength(50);

        builder.Property(x => x.Address)
            .HasColumnName("address");

        builder.HasIndex(x => x.Email)
            .IsUnique();

        builder.HasIndex(x => x.MemberCode)
            .IsUnique()
            .HasFilter("member_code IS NOT NULL");

        builder.HasIndex(x => x.RoleId);

        builder.HasOne(x => x.Role)
            .WithMany(r => r.Users)
            .HasForeignKey(x => x.RoleId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
