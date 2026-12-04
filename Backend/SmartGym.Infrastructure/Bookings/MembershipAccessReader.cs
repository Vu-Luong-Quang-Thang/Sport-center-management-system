using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Bookings;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Bookings;

public sealed class MembershipAccessReader(SmartGymDbContext db) : IMembershipAccessReader
{
    public async Task<bool> HasActiveAccessAsync(
        Guid memberId,
        Guid sportId,
        Guid? subscriptionId,
        CancellationToken cancellationToken)
    {
        var result = await db.Database.SqlQuery<int>($"""
            SELECT CASE WHEN EXISTS (
                SELECT 1
                FROM subscriptions
                WHERE user_id = {memberId}
                  AND ({subscriptionId} IS NULL OR id = {subscriptionId})
                  AND (sport_id IS NULL OR sport_id = {sportId})
                  AND LOWER(CAST(payment_status AS text)) IN ('completed', 'paid')
                  AND start_date <= NOW()
                  AND end_date >= NOW()
            ) THEN 1 ELSE 0 END AS "Value"
            """).SingleAsync(cancellationToken);

        return result == 1;
    }
}
