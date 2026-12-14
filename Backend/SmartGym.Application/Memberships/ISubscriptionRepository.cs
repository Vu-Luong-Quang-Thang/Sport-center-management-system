using SmartGym.Domain.Entities;

namespace SmartGym.Application.Memberships;

public interface ISubscriptionRepository
{
    Task<IReadOnlyList<Subscription>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<Subscription?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task AddAsync(Subscription subscription, CancellationToken cancellationToken = default);
    Task<bool> TryAddWithoutOverlappingMembershipAsync(
        Subscription subscription,
        DateTime startsAt,
        DateTime endsAt,
        Guid? excludedSubscriptionId = null,
        CancellationToken cancellationToken = default);
    Task<bool> TryAddUpgradeWithoutPendingRequestAsync(
        Subscription subscription,
        AuditLog auditLog,
        CancellationToken cancellationToken = default);
    Task<int> CancelPendingInvoicesAsync(Guid subscriptionId, Guid actorId, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
    Task<int> ExpireOverdueAsync(DateTime utcDate, CancellationToken cancellationToken = default);
}
