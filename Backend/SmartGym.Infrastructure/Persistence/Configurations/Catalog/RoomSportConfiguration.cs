using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Catalog;

public sealed class RoomSportConfiguration : IEntityTypeConfiguration<RoomSport>
{
    public void Configure(EntityTypeBuilder<RoomSport> builder)
    {
        builder.ToTable("room_sports");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id")
            .HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.RoomId)
            .HasColumnName("room_id")
            .IsRequired();

        builder.Property(x => x.SportId)
            .HasColumnName("sport_id")
            .IsRequired();

        builder.HasIndex(x => new { x.RoomId, x.SportId }).IsUnique();
        builder.HasIndex(x => x.SportId);

        builder.HasOne(x => x.Room)
            .WithMany(r => r.RoomSports)
            .HasForeignKey(x => x.RoomId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Sport)
            .WithMany(s => s.RoomSports)
            .HasForeignKey(x => x.SportId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
