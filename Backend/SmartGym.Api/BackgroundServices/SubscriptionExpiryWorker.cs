using SmartGym.Application.Memberships;
using SmartGym.Application.Common;

namespace SmartGym.Api.BackgroundServices;

public sealed class SubscriptionExpiryWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<SubscriptionExpiryWorker> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromHours(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var repository = scope.ServiceProvider.GetRequiredService<ISubscriptionRepository>();
                var expired = await repository.ExpireOverdueAsync(CenterTime.ToLocal(DateTime.UtcNow).Date, stoppingToken);
                if (expired > 0)
                    logger.LogInformation("Marked {Count} overdue subscriptions as expired.", expired);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "Failed to expire overdue subscriptions.");
            }

            await Task.Delay(Interval, stoppingToken);
        }
    }
}
