using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Bookings;

namespace SmartGym.Infrastructure.Persistence.Configurations.Bookings;

public sealed class GroupClassConfiguration : IEntityTypeConfiguration<GroupClass>
{
    public void Configure(EntityTypeBuilder<GroupClass> entity)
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
        entity.Property(x => x.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()");
        entity.Property(x => x.Level).HasColumnName("level").HasMaxLength(50);
        entity.Property(x => x.Room).HasColumnName("room").HasMaxLength(100);
        entity.Property(x => x.ApprovalStatus).HasColumnName("approval_status").HasMaxLength(50);
        entity.Ignore(x => x.EndsAt);
        entity.Ignore(x => x.IsBookable);
        entity.Ignore(x => x.HasAvailableSeat);
    }
}
