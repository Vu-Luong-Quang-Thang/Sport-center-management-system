using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Catalog;

public sealed class RoomConfiguration : IEntityTypeConfiguration<Room>
{
    public void Configure(EntityTypeBuilder<Room> builder)
    {
        builder.ToTable("rooms");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id")
            .HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.FacilityId)
            .HasColumnName("facility_id")
            .IsRequired();

        builder.Property(x => x.SportId)
            .HasColumnName("sport_id");

        builder.Property(x => x.Name)
            .HasColumnName("name")
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(x => x.MaxCapacity)
            .HasColumnName("max_capacity")
            .IsRequired();

        builder.Property(x => x.RoomType)
            .HasColumnName("room_type")
            .HasMaxLength(50)
            .HasDefaultValue(RoomTypes.General)
            .IsRequired();

        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasDefaultValue(true);

        builder.Property(x => x.CreatedAt)
            .HasColumnName("created_at")
            .HasColumnType("timestamptz")
            .HasDefaultValueSql("now()");

        builder.HasIndex(x => new { x.FacilityId, x.Status });
        builder.HasIndex(x => x.SportId)
            .HasFilter("sport_id IS NOT NULL");

        builder.HasOne(x => x.Facility)
            .WithMany(f => f.Rooms)
            .HasForeignKey(x => x.FacilityId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Sport)
            .WithMany()
            .HasForeignKey(x => x.SportId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
