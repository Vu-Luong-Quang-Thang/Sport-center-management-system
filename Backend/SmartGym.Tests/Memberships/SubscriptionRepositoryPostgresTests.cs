using Microsoft.EntityFrameworkCore;
using Npgsql;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Memberships;
using SmartGym.Infrastructure.Persistence;
using SmartGym.Tests.Bookings;
using Testcontainers.PostgreSql;

namespace SmartGym.Tests.Memberships;

public sealed class SubscriptionRepositoryPostgresTests : IAsyncLifetime
{
    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:16-alpine")
        .WithDatabase("smartgym_subscription_tests")
        .WithUsername("smartgym")
        .WithPassword("smartgym_tests")
        .Build();

    public async Task InitializeAsync()
    {
        await _postgres.StartAsync();
        await using var connection = new NpgsqlConnection(_postgres.GetConnectionString());
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = """
            CREATE TABLE subscriptions (
                id uuid PRIMARY KEY,
                user_id uuid NOT NULL,
                package_id varchar(100) NULL,
                sport_id uuid NULL,
                facility_id uuid NULL,
                billing_period varchar(20) NULL,
                duration_months integer NULL,
                quantity integer NOT NULL DEFAULT 1,
                change_type varchar(20) NOT NULL DEFAULT 'new',
                previous_subscription_id uuid NULL,
                credit_applied numeric(12,2) NOT NULL DEFAULT 0,
                total_amount numeric(12,2) NOT NULL,
                discount_pct numeric(6,2) NOT NULL,
                discount_amount numeric(12,2) NOT NULL,
                package_snapshot_json jsonb NULL,
                payment_method varchar(30) NULL,
                payment_status varchar(30) NOT NULL DEFAULT 'pending',
                start_date date NOT NULL,
                end_date date NOT NULL,
                auto_renew boolean NOT NULL DEFAULT false,
                created_at timestamptz NOT NULL DEFAULT now(),
                paid_at timestamptz NULL
            );
            CREATE TABLE audit_logs (
                id uuid PRIMARY KEY,
                actor_id uuid NULL,
                action varchar(100) NOT NULL,
                entity_type varchar(100) NOT NULL,
                entity_id uuid NULL,
                old_value jsonb NULL,
                new_value jsonb NULL,
                ip_address varchar(64) NULL,
                created_at timestamptz NOT NULL DEFAULT now()
            );
            """;
        await command.ExecuteNonQueryAsync();
    }

    public Task DisposeAsync() => _postgres.DisposeAsync().AsTask();

    [DockerFact]
    public async Task ConcurrentMembershipRequestsForSameUser_OnlyOneOverlappingSubscriptionIsInserted()
    {
        var userId = Guid.NewGuid();
        var today = DateTime.UtcNow.Date;
        var start = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var attempts = Enumerable.Range(0, 8).Select(async _ =>
        {
            await start.Task;
            await using var db = CreateDbContext();
            var subscription = new Subscription
            {
                UserId = userId,
                PackageId = "test-package",
                PaymentStatus = "pending",
                StartDate = today,
                EndDate = today.AddMonths(1),
                TotalAmount = 100m
            };

            return await new SubscriptionRepository(db)
                .TryAddWithoutOverlappingMembershipAsync(subscription, today, today.AddMonths(1));
        }).ToArray();

        start.SetResult();
        var results = await Task.WhenAll(attempts);

        Assert.Single(results, added => added);
        await using var verificationDb = CreateDbContext();
        Assert.Equal(1, await verificationDb.Subscriptions.CountAsync(x => x.UserId == userId));
    }

    [DockerFact]
    public async Task ConcurrentUpgradeRequestsForSameOriginalSubscription_OnlyOnePendingRequestIsInserted()
    {
        var userId = Guid.NewGuid();
        var previousId = Guid.NewGuid();
        var today = DateTime.UtcNow.Date;
        await using (var seedDb = CreateDbContext())
        {
            seedDb.Subscriptions.Add(new Subscription
            {
                Id = previousId,
                UserId = userId,
                PackageId = "old-package",
                PaymentStatus = "completed",
                StartDate = today,
                EndDate = today.AddDays(29),
                TotalAmount = 490_000m
            });
            await seedDb.SaveChangesAsync();
        }

        var start = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var attempts = Enumerable.Range(0, 8).Select(async _ =>
        {
            await start.Task;
            await using var db = CreateDbContext();
            var upgrade = new Subscription
            {
                UserId = userId,
                PackageId = "new-package",
                ChangeType = "upgrade",
                PreviousSubscriptionId = previousId,
                PaymentStatus = "pending",
                StartDate = today,
                EndDate = today.AddMonths(1),
                TotalAmount = 400_000m
            };
            var audit = new AuditLog
            {
                ActorId = userId,
                Action = "subscription.upgrade_requested",
                EntityType = "subscription",
                EntityId = upgrade.Id
            };

            return await new SubscriptionRepository(db)
                .TryAddUpgradeWithoutPendingRequestAsync(upgrade, audit);
        }).ToArray();

        start.SetResult();
        var results = await Task.WhenAll(attempts);

        Assert.Single(results, added => added);
        await using var verificationDb = CreateDbContext();
        Assert.Equal(1, await verificationDb.Subscriptions.CountAsync(x =>
            x.UserId == userId && x.PreviousSubscriptionId == previousId && x.PaymentStatus == "pending"));
        Assert.Equal(1, await verificationDb.AuditLogs.CountAsync(x => x.Action == "subscription.upgrade_requested"));
    }

    private SmartGymDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseNpgsql(_postgres.GetConnectionString())
            .Options;
        return new SmartGymDbContext(options);
    }
}
