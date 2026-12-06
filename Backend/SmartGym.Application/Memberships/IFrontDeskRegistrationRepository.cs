using SmartGym.Domain.Entities;

namespace SmartGym.Application.Memberships;

public interface IFrontDeskRegistrationRepository
{
    Task RegisterAtomicallyAsync(User user, Subscription subscription, AuditLog auditLog, CancellationToken cancellationToken = default);
}
