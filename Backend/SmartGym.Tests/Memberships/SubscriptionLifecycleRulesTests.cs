using SmartGym.Application.Memberships;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Tests.Memberships;

public sealed class SubscriptionLifecycleRulesTests
{
    [Theory]
    [InlineData(SubscriptionPaymentStatuses.Completed, true)]
    [InlineData(SubscriptionPaymentStatuses.Suspended, false)]
    [InlineData(SubscriptionPaymentStatuses.Cancelled, false)]
    [InlineData(SubscriptionPaymentStatuses.Pending, false)]
    [InlineData(SubscriptionPaymentStatuses.Expired, false)]
    public void ExpiryPredicate_ExpiresOnlyOverdueCompletedSubscriptions(string status, bool expected)
    {
        var today = DateTime.UtcNow.Date;
        var subscription = new Subscription
        {
            PaymentStatus = status,
            StartDate = today.AddDays(-10),
            EndDate = today.AddDays(-1)
        };

        var shouldExpire = SubscriptionLifecycleRules.OverdueCompletedAt(today).Compile()(subscription);

        Assert.Equal(expected, shouldExpire);
    }

    [Fact]
    public void ExpiryPredicate_DoesNotExpireSubscriptionThatEndsToday()
    {
        var today = DateTime.UtcNow.Date;
        var subscription = new Subscription
        {
            PaymentStatus = SubscriptionPaymentStatuses.Completed,
            StartDate = today.AddDays(-1),
            EndDate = today
        };

        Assert.False(SubscriptionLifecycleRules.OverdueCompletedAt(today).Compile()(subscription));
    }
}
