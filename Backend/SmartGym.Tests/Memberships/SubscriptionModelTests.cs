using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Memberships;

public sealed class SubscriptionModelTests
{
    [Fact]
    public void SmartGymDbContext_MapsSubscriptionAndAuditTables()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"subscription-schema-{Guid.NewGuid()}")
            .Options;
        using var db = new SmartGymDbContext(options);

        var subscription = db.Model.FindEntityType(typeof(Subscription));
        var subscriptionSport = db.Model.FindEntityType(typeof(SubscriptionSport));
        var auditLog = db.Model.FindEntityType(typeof(AuditLog));

        Assert.Equal("subscriptions", subscription?.GetTableName());
        Assert.Equal("subscription_sports", subscriptionSport?.GetTableName());
        Assert.Equal(nameof(SubscriptionSport.Id), subscriptionSport?.FindPrimaryKey()?.Properties.Single().Name);
        Assert.Contains(subscriptionSport!.GetIndexes(), index => index.IsUnique
            && index.Properties.Select(property => property.Name)
                .SequenceEqual([nameof(SubscriptionSport.SubscriptionId), nameof(SubscriptionSport.SportId)]));
        Assert.Equal("audit_logs", auditLog?.GetTableName());
        Assert.Equal("payment_status", subscription?.FindProperty(nameof(Subscription.PaymentStatus))?.GetColumnName());
        Assert.Equal("subscription_id", subscriptionSport?.FindProperty(nameof(SubscriptionSport.SubscriptionId))?.GetColumnName());
        Assert.Equal("actor_id", auditLog?.FindProperty(nameof(AuditLog.ActorId))?.GetColumnName());
        Assert.Equal("old_value", auditLog?.FindProperty(nameof(AuditLog.OldValue))?.GetColumnName());
        Assert.Equal("new_value", auditLog?.FindProperty(nameof(AuditLog.NewValue))?.GetColumnName());
    }
}
