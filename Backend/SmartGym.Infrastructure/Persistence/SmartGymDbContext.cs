using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Bookings;

namespace SmartGym.Infrastructure.Persistence;

public sealed class SmartGymDbContext(DbContextOptions<SmartGymDbContext> options) : DbContext(options)
{
    public DbSet<GroupClass> Classes => Set<GroupClass>();
    public DbSet<ClassBooking> ClassBookings => Set<ClassBooking>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<GroupClass>(entity =>
        {
            entity.ToTable("classes");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.SportId).HasColumnName("sport_id");
            entity.Property(x => x.CoachId).HasColumnName("coach_id");
            entity.Property(x => x.FacilityId).HasColumnName("facility_id");
            entity.Property(x => x.ClassName).HasColumnName("class_name").HasMaxLength(200);
            entity.Property(x => x.ScheduleTime).HasColumnName("schedule_time");
            entity.Property(x => x.DurationMinutes).HasColumnName("duration_minutes");
            entity.Property(x => x.Capacity).HasColumnName("capacity");
            entity.Property(x => x.CurrentEnrolled).HasColumnName("current_enrolled");
            entity.Property(x => x.Status).HasColumnName("status");
            entity.Property(x => x.ApprovalStatus).HasColumnName("approval_status").HasMaxLength(20);
            entity.Property(x => x.ParentId).HasColumnName("parent_id");
            entity.Property(x => x.SessionNumber).HasColumnName("session_number");
            entity.Property(x => x.TotalSessions).HasColumnName("total_sessions");
            entity.Ignore(x => x.EndsAt);
            entity.Ignore(x => x.IsBookable);
            entity.Ignore(x => x.HasAvailableSeat);
        });

        modelBuilder.Entity<ClassBooking>(entity =>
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
                    value => value.ToString().ToLowerInvariant(),
                    value => Enum.Parse<BookingStatus>(value, true))
                .HasMaxLength(30);
            entity.Property(x => x.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()");
            entity.Ignore(x => x.CancelledAt);
            entity.Ignore(x => x.OccupiesSeat);
            entity.HasIndex(x => new { x.UserId, x.ClassId }).IsUnique();
            entity.HasIndex(x => new { x.ClassId, x.Status, x.CreatedAt });
        });
    }
}
