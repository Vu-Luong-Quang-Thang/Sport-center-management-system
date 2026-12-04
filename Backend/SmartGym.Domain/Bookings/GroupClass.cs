namespace SmartGym.Domain.Bookings;

public sealed class GroupClass
{
    private GroupClass() { }

    public GroupClass(
        Guid id,
        Guid sportId,
        Guid? coachId,
        Guid facilityId,
        string className,
        DateTimeOffset scheduleTime,
        int durationMinutes,
        int capacity,
        Guid? parentId = null,
        int sessionNumber = 1,
        int totalSessions = 1)
    {
        if (string.IsNullOrWhiteSpace(className))
            throw new ArgumentException("Class name is required.", nameof(className));
        if (durationMinutes <= 0)
            throw new ArgumentOutOfRangeException(nameof(durationMinutes));
        if (capacity <= 0)
            throw new ArgumentOutOfRangeException(nameof(capacity));

        Id = id;
        SportId = sportId;
        CoachId = coachId;
        FacilityId = facilityId;
        ClassName = className.Trim();
        ScheduleTime = scheduleTime;
        DurationMinutes = durationMinutes;
        Capacity = capacity;
        ParentId = parentId;
        SessionNumber = sessionNumber;
        TotalSessions = totalSessions;
    }

    public Guid Id { get; private set; }
    public Guid SportId { get; private set; }
    public Guid? CoachId { get; private set; }
    public Guid FacilityId { get; private set; }
    public string ClassName { get; private set; } = string.Empty;
    public DateTimeOffset ScheduleTime { get; private set; }
    public int DurationMinutes { get; private set; }
    public int Capacity { get; private set; }
    public int CurrentEnrolled { get; private set; }
    public bool Status { get; private set; } = true;
    public string ApprovalStatus { get; private set; } = "approved";
    public Guid? ParentId { get; private set; }
    public int SessionNumber { get; private set; } = 1;
    public int TotalSessions { get; private set; } = 1;

    public DateTimeOffset EndsAt => ScheduleTime.AddMinutes(DurationMinutes);
    public bool IsBookable => Status && ApprovalStatus == "approved" && ScheduleTime > DateTimeOffset.UtcNow;
    public bool HasAvailableSeat => IsBookable && CurrentEnrolled < Capacity;

    public void ReserveSeat()
    {
        if (!HasAvailableSeat)
            throw new InvalidOperationException("The class has no available seats.");
        CurrentEnrolled++;
    }

    public void ReleaseSeat()
    {
        if (CurrentEnrolled > 0)
            CurrentEnrolled--;
    }
}
