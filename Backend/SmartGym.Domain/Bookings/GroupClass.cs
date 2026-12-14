namespace SmartGym.Domain.Bookings;

public sealed partial class GroupClass
{
    private GroupClass() { }

    public GroupClass(
        Guid id,
        Guid? sportId,
        Guid? coachId,
        Guid? facilityId,
        string className,
        DateTimeOffset scheduleTime,
        int durationMinutes,
        int capacity)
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
        ScheduleTime = scheduleTime.ToUniversalTime();
        DurationMinutes = durationMinutes;
        Capacity = capacity;
        CreatedAt = DateTimeOffset.UtcNow;
    }

    public Guid Id { get; private set; }
    public Guid? SportId { get; private set; }
    public Guid? CoachId { get; private set; }
    public Guid? FacilityId { get; private set; }
    public string ClassName { get; private set; } = string.Empty;
    public DateTimeOffset ScheduleTime { get; private set; }
    public int DurationMinutes { get; private set; }
    public int Capacity { get; private set; }
    public int CurrentEnrolled { get; private set; }
    public bool Status { get; private set; } = true;
    public string ApprovalStatus { get; private set; } = "approved";
    public DateTimeOffset EndsAt => ScheduleTime.AddMinutes(DurationMinutes);
    public bool IsBookable => Status && ApprovalStatus == "approved" && ScheduleTime > DateTimeOffset.UtcNow;
    public bool HasAvailableSeat => IsBookable && CurrentEnrolled < Capacity;

    public int GetEffectiveBookingCapacity(int? roomMaxCapacity) =>
        roomMaxCapacity.HasValue
            ? Math.Min(Capacity, Math.Max(0, roomMaxCapacity.Value))
            : Capacity;

    public bool HasAvailableSeatWithin(int? roomMaxCapacity) =>
        IsBookable && CurrentEnrolled < GetEffectiveBookingCapacity(roomMaxCapacity);

    public void ReserveSeat()
    {
        if (!HasAvailableSeat)
            throw new InvalidOperationException("The class has no available seats.");
        CurrentEnrolled++;
    }

    public void ReserveSeatWithin(int? roomMaxCapacity)
    {
        if (!HasAvailableSeatWithin(roomMaxCapacity))
            throw new InvalidOperationException("Lớp học hoặc phòng được chỉ định không còn chỗ trống.");
        CurrentEnrolled++;
    }

    public void ReleaseSeat()
    {
        if (CurrentEnrolled > 0)
            CurrentEnrolled--;
    }
}
