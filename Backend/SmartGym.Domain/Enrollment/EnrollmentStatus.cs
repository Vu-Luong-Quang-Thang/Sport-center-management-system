namespace SmartGym.Domain.Enrollment;

public enum EnrollmentStatus
{
    Held,
    Confirmed,
    Cancelled,
    Expired,
    Refunded
}

public enum SessionEnrollmentStatus
{
    Scheduled,
    Cancelled,
    Expired
}

public enum WaitlistStatus
{
    Waiting,
    Promoted,
    Cancelled
}
