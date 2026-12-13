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
        var result = subscriptionId.HasValue
            ? await db.Database.SqlQuery<int>($"""
                SELECT CASE WHEN EXISTS (
                    SELECT 1
                    FROM subscriptions s
                    WHERE s.user_id = {memberId}
                      AND s.id = {subscriptionId.Value}
                      AND LOWER(CAST(s.payment_status AS text)) IN ('completed', 'paid')
                      AND s.start_date <= (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
                      AND s.end_date >= (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
                      AND (
                          s.sport_id = {sportId}
                          OR EXISTS (
                              SELECT 1
                              FROM subscription_sports ss
                              WHERE ss.subscription_id = s.id
                                AND ss.sport_id = {sportId}
                          )
                          OR (
                              s.sport_id IS NULL
                              AND NOT EXISTS (
                                  SELECT 1
                                  FROM subscription_sports ss
                                  WHERE ss.subscription_id = s.id
                              )
                          )
                      )
                ) THEN 1 ELSE 0 END AS "Value"
                """).SingleAsync(cancellationToken)
            : await db.Database.SqlQuery<int>($"""
                SELECT CASE WHEN EXISTS (
                    SELECT 1
                    FROM subscriptions s
                    WHERE s.user_id = {memberId}
                      AND LOWER(CAST(s.payment_status AS text)) IN ('completed', 'paid')
                      AND s.start_date <= (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
                      AND s.end_date >= (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
                      AND (
                          s.sport_id = {sportId}
                          OR EXISTS (
                              SELECT 1
                              FROM subscription_sports ss
                              WHERE ss.subscription_id = s.id
                                AND ss.sport_id = {sportId}
                          )
                          OR (
                              s.sport_id IS NULL
                              AND NOT EXISTS (
                                  SELECT 1
                                  FROM subscription_sports ss
                                  WHERE ss.subscription_id = s.id
                              )
                          )
                      )
                ) THEN 1 ELSE 0 END AS "Value"
                """).SingleAsync(cancellationToken);

        return result == 1;
    }
}
