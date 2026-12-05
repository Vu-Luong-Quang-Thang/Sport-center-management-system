using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence.Configurations.Memberships;

public sealed class SubscriptionSportConfiguration : IEntityTypeConfiguration<SubscriptionSport>
{
    public void Configure(EntityTypeBuilder<SubscriptionSport> builder)
    {
        builder.ToTable("subscription_sports");
        builder.HasKey(x => new { x.SubscriptionId, x.SportId });
        builder.Property(x => x.SubscriptionId).HasColumnName("subscription_id");
        builder.Property(x => x.SportId).HasColumnName("sport_id");
        builder.HasIndex(x => x.SportId);
    }
}
