using System.Linq.Expressions;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Memberships;

public static class SubscriptionLifecycleRules
{
    public static bool CanSuspend(Subscription subscription, DateTime utcDate)
    {
        var date = utcDate.Date;
        return IsStatus(subscription, SubscriptionPaymentStatuses.Completed)
            && subscription.StartDate.Date <= date
            && subscription.EndDate.Date >= date;
    }

    public static bool CanReactivate(Subscription subscription, DateTime utcDate)
    {
        var date = utcDate.Date;
        return IsStatus(subscription, SubscriptionPaymentStatuses.Suspended)
            && subscription.StartDate.Date <= date
            && subscription.EndDate.Date >= date;
    }

    public static bool IsStatus(Subscription subscription, string status) =>
        string.Equals(subscription.PaymentStatus, status, StringComparison.OrdinalIgnoreCase);

    public static Expression<Func<Subscription, bool>> OverdueCompletedAt(DateTime utcDate)
    {
        var date = utcDate.Date;
        return subscription =>
            subscription.PaymentStatus == SubscriptionPaymentStatuses.Completed
            && subscription.EndDate < date;
    }
}
