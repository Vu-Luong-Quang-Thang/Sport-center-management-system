using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Bookings;

namespace SmartGym.Infrastructure.Persistence.Configurations.Bookings;

public sealed class ClassBookingConfiguration : IEntityTypeConfiguration<ClassBooking>
{
    public void Configure(EntityTypeBuilder<ClassBooking> entity)
    {
        entity.ToTable("class_bookings");
        entity.HasKey(x => x.Id);
        entity.Property(x => x.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
        entity.Property(x => x.UserId).HasColumnName("user_id");
        entity.Property(x => x.ClassId).HasColumnName("class_id");
        entity.Property(x => x.SubscriptionId).HasColumnName("subscription_id");
        entity.Property(x => x.Status)
            .HasColumnName("status")
            .HasConversion(
                value => ToDatabaseValue(value),
                value => FromDatabaseValue(value))
            .HasMaxLength(50);
        entity.Property(x => x.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()");
        entity.Ignore(x => x.CancelledAt);
        entity.Ignore(x => x.OccupiesSeat);
        entity.HasIndex(x => new { x.UserId, x.ClassId }).IsUnique();
        entity.HasIndex(x => new { x.ClassId, x.Status, x.CreatedAt });
    }

    private static string ToDatabaseValue(BookingStatus status) => status switch
    {
        BookingStatus.ClassCancelled => "class_cancelled",
        _ => status.ToString().ToLowerInvariant()
    };

    private static BookingStatus FromDatabaseValue(string status) => status.Trim().ToLowerInvariant() switch
    {
        "pending" => BookingStatus.Pending,
        "confirmed" => BookingStatus.Confirmed,
        "waiting" or "waitlisted" => BookingStatus.Waiting,
        "cancelled" or "canceled" => BookingStatus.Cancelled,
        "rejected" => BookingStatus.Rejected,
        "class_cancelled" or "classcancelled" => BookingStatus.ClassCancelled,
        _ => throw new InvalidOperationException($"Unsupported booking status '{status}'.")
    };
}
