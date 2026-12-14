using SmartGym.Domain.Entities;

namespace SmartGym.Application.Sports;

public interface ICoachSportRepository
{
    Task<Coach?> GetCoachByIdAsync(Guid coachId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Coach>> GetAllCoachesAsync(
        bool includeInactive = false,
        Guid? facilityId = null,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Sport>> GetAssignedSportsAsync(Guid coachId, bool includeInactiveSports = false, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Coach>> GetQualifiedCoachesBySportAsync(
        Guid sportId,
        bool includeInactiveCoaches = false,
        Guid? facilityId = null,
        CancellationToken cancellationToken = default);
    Task<bool> IsCoachQualifiedAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default);
    Task<bool> HasFutureActiveClassesAsync(Guid coachId, Guid sportId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
    Task ReplaceAssignmentsAsync(Guid coachId, IReadOnlyCollection<Guid> sportIds, CancellationToken cancellationToken = default);
    Task AddAssignmentAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default);
    Task<bool> RemoveAssignmentAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default);
}
