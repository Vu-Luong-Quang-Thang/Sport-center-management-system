namespace SmartGym.Application.Bookings;

public sealed class PersonalScheduleService(IPersonalScheduleReader reader)
{
    public Task<IReadOnlyList<ScheduleEntry>> GetMemberAsync(Guid memberId, CancellationToken cancellationToken) =>
        reader.GetMemberScheduleAsync(memberId, cancellationToken);

    public Task<IReadOnlyList<ScheduleEntry>> GetCoachAsync(Guid coachId, CancellationToken cancellationToken) =>
        reader.GetCoachScheduleAsync(coachId, cancellationToken);

    public Task<IReadOnlyList<ScheduleEntry>> GetManagerAsync(CancellationToken cancellationToken) =>
        reader.GetManagerScheduleAsync(cancellationToken);
}
