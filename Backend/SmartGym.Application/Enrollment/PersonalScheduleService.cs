namespace SmartGym.Application.Enrollment;

public sealed class PersonalScheduleService(IPersonalScheduleReader scheduleReader)
{
    public Task<IReadOnlyList<ScheduleEntry>> GetMemberAsync(Guid memberId, CancellationToken cancellationToken) =>
        scheduleReader.GetMemberScheduleAsync(memberId, cancellationToken);

    public Task<IReadOnlyList<ScheduleEntry>> GetCoachAsync(Guid coachId, CancellationToken cancellationToken) =>
        scheduleReader.GetCoachScheduleAsync(coachId, cancellationToken);

    public Task<IReadOnlyList<ScheduleEntry>> GetManagerAsync(CancellationToken cancellationToken) =>
        scheduleReader.GetManagerScheduleAsync(cancellationToken);
}
