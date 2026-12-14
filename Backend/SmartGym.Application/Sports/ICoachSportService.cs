namespace SmartGym.Application.Sports;

public interface ICoachSportService
{
    Task<IReadOnlyList<SportCoachSummaryResponse>> GetCoachesAsync(
        bool includeInactive = false,
        bool includeEmail = false,
        Guid? facilityId = null,
        CancellationToken cancellationToken = default);
    Task<CoachSportAssignmentResponse> GetCoachSportsAsync(Guid coachId, bool includeInactiveSports = false, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SportCoachSummaryResponse>> GetSportCoachesAsync(
        Guid sportId,
        bool includeInactiveCoaches = false,
        bool includeEmail = false,
        Guid? facilityId = null,
        CancellationToken cancellationToken = default);
    Task<CoachQualificationResponse> IsCoachQualifiedAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default);
    Task<CoachSportAssignmentResponse> ReplaceCoachSportsAsync(Guid coachId, AssignCoachSportsRequest request, CancellationToken cancellationToken = default);
    Task<CoachSportAssignmentResponse> AssignSportToCoachAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default);
    Task RemoveSportFromCoachAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default);
}
