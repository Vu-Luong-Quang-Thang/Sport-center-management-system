namespace SmartGym.Application.Bookings;

public interface IMembershipAccessReader
{
    Task<bool> HasActiveAccessAsync(
        Guid memberId,
        Guid sportId,
        Guid? subscriptionId,
        CancellationToken cancellationToken);
}

public interface IClassBookingRepository
{
    Task<Guid?> GetClassSportIdAsync(Guid classId, CancellationToken cancellationToken);
    Task<bool> HasScheduleConflictAsync(Guid memberId, Guid classId, CancellationToken cancellationToken);
    Task<BookingResult> BookAsync(
        Guid memberId,
        Guid classId,
        Guid? subscriptionId,
        CancellationToken cancellationToken);
    Task<BookingResult> CancelAsync(Guid memberId, Guid classId, CancellationToken cancellationToken);
}

public interface IPersonalScheduleReader
{
    Task<IReadOnlyList<ScheduleEntry>> GetMemberScheduleAsync(Guid memberId, CancellationToken cancellationToken);
    Task<IReadOnlyList<ScheduleEntry>> GetCoachScheduleAsync(Guid coachId, CancellationToken cancellationToken);
    Task<IReadOnlyList<ScheduleEntry>> GetManagerScheduleAsync(CancellationToken cancellationToken);
}
