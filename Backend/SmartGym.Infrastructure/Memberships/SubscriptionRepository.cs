using Microsoft.EntityFrameworkCore;
using System.Data;
using SmartGym.Application.Memberships;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using System.Text.Json;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Memberships;

public sealed class SubscriptionRepository(SmartGymDbContext dbContext) : ISubscriptionRepository
{
    public async Task<IReadOnlyList<Subscription>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) =>
        await QuerySubscriptions().Where(x => x.UserId == userId)
            .OrderByDescending(x => x.CreatedAt).ToListAsync(cancellationToken);

    public Task<Subscription?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        QuerySubscriptions().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public async Task AddAsync(Subscription subscription, CancellationToken cancellationToken = default)
    {
        await dbContext.Subscriptions.AddAsync(subscription, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<bool> TryAddWithoutOverlappingMembershipAsync(
        Subscription subscription,
        DateTime startsAt,
        DateTime endsAt,
        Guid? excludedSubscriptionId = null,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(subscription);
        startsAt = startsAt.Date;
        endsAt = endsAt.Date;

        if (!dbContext.Database.IsRelational())
            return await TryAddWithoutOverlapInCurrentContextAsync(subscription, startsAt, endsAt, excludedSubscriptionId, cancellationToken);

        // Serialize membership creation for this user. PostgreSQL advisory transaction locks
        // avoid a schema migration while making the overlap check and insert one atomic operation.
        await using var transaction = await dbContext.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken);
        var lockKey = BitConverter.ToInt64(subscription.UserId.ToByteArray(), 0);
        await dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock({lockKey})",
            cancellationToken);

        if (await HasOverlappingMembershipAsync(subscription.UserId, startsAt, endsAt, excludedSubscriptionId, cancellationToken))
            return false;

        await dbContext.Subscriptions.AddAsync(subscription, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return true;
    }

    private async Task<bool> TryAddWithoutOverlapInCurrentContextAsync(
        Subscription subscription,
        DateTime startsAt,
        DateTime endsAt,
        Guid? excludedSubscriptionId,
        CancellationToken cancellationToken)
    {
        if (await HasOverlappingMembershipAsync(subscription.UserId, startsAt, endsAt, excludedSubscriptionId, cancellationToken))
            return false;

        await dbContext.Subscriptions.AddAsync(subscription, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    private Task<bool> HasOverlappingMembershipAsync(
        Guid userId,
        DateTime startsAt,
        DateTime endsAt,
        Guid? excludedSubscriptionId,
        CancellationToken cancellationToken) =>
        dbContext.Subscriptions.AsNoTracking().AnyAsync(subscription =>
            subscription.UserId == userId
            && (excludedSubscriptionId == null || subscription.Id != excludedSubscriptionId)
            && (subscription.PaymentStatus == SubscriptionPaymentStatuses.Pending
                || subscription.PaymentStatus == SubscriptionPaymentStatuses.Completed
                || subscription.PaymentStatus == SubscriptionPaymentStatuses.Suspended)
            && subscription.StartDate.Date <= endsAt
            && subscription.EndDate.Date >= startsAt,
            cancellationToken);

    public async Task<int> CancelPendingInvoicesAsync(
        Guid subscriptionId,
        Guid actorId,
        CancellationToken cancellationToken = default)
    {
        const string reason = "Tự động hủy do hủy đăng ký gói tập";
        var invoices = await dbContext.Invoices
            .Where(x => x.SubscriptionId == subscriptionId && x.Status == InvoiceStatuses.Pending)
            .ToListAsync(cancellationToken);

        foreach (var invoice in invoices)
        {
            var previousStatus = invoice.Status;
            invoice.Cancel(reason);
            dbContext.AuditLogs.Add(new AuditLog
            {
                ActorId = actorId,
                Action = "invoice.cancelled",
                EntityType = "invoice",
                EntityId = invoice.Id,
                OldValue = JsonSerializer.Serialize(new { status = previousStatus }),
                NewValue = JsonSerializer.Serialize(new { status = invoice.Status, reason = invoice.Note })
            });
        }

        return invoices.Count;
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        dbContext.SaveChangesAsync(cancellationToken);

    public Task<int> ExpireOverdueAsync(DateTime utcDate, CancellationToken cancellationToken = default) =>
        dbContext.Subscriptions
            .Where(SubscriptionLifecycleRules.OverdueCompletedAt(utcDate))
            .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.PaymentStatus, SubscriptionPaymentStatuses.Expired), cancellationToken);

    private IQueryable<Subscription> QuerySubscriptions() => dbContext.Subscriptions
        .Include(x => x.Package)
        .Include(x => x.Sports)
        .AsSplitQuery();
}
