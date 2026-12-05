using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Memberships;
using SmartGym.Domain.Entities;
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

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        dbContext.SaveChangesAsync(cancellationToken);

    public Task<int> ExpireOverdueAsync(DateTime utcDate, CancellationToken cancellationToken = default) =>
        dbContext.Subscriptions
            .Where(x => x.PaymentStatus == "completed" && x.EndDate < utcDate.Date)
            .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.PaymentStatus, "expired"), cancellationToken);

    private IQueryable<Subscription> QuerySubscriptions() => dbContext.Subscriptions
        .Include(x => x.Package)
        .Include(x => x.Sports)
        .AsSplitQuery();
}
