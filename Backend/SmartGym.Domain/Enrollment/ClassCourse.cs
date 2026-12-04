namespace SmartGym.Domain.Enrollment;

public sealed class ClassCourse
{
    private ClassCourse() { }

    public ClassCourse(Guid id, Guid sportId, Guid coachId, int capacity)
    {
        if (capacity <= 0)
            throw new ArgumentOutOfRangeException(nameof(capacity));

        Id = id;
        SportId = sportId;
        CoachId = coachId;
        Capacity = capacity;
    }

    public Guid Id { get; private set; }
    public Guid SportId { get; private set; }
    public Guid CoachId { get; private set; }
    public int Capacity { get; private set; }
    public int SeatsTaken { get; private set; }
    public bool IsOpenForEnrollment { get; private set; } = true;
    public ICollection<ClassSession> Sessions { get; private set; } = new List<ClassSession>();

    public bool HasAvailableSeat => IsOpenForEnrollment && SeatsTaken < Capacity;

    public void ReserveSeat()
    {
        if (!HasAvailableSeat)
            throw new InvalidOperationException("The course has no available seats.");

        SeatsTaken++;
    }

    public void ReleaseSeat()
    {
        if (SeatsTaken > 0)
            SeatsTaken--;
    }
}
