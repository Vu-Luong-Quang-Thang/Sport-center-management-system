using SmartGym.Domain.Enrollment;

namespace SmartGym.Tests.Enrollment;

public sealed class EnrollmentDomainTests
{
    [Fact]
    public void Course_PreventsOverbooking()
    {
        var course = new ClassCourse(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 1);
        course.ReserveSeat();

        Assert.Throws<InvalidOperationException>(course.ReserveSeat);
        Assert.Equal(1, course.SeatsTaken);
    }

    [Fact]
    public void Enrollment_CannotConfirmExpiredHold()
    {
        var now = DateTimeOffset.UtcNow;
        var enrollment = new CourseEnrollment(
            Guid.NewGuid(),
            Guid.NewGuid(),
            Guid.NewGuid(),
            "request-1",
            now.AddHours(-1),
            now.AddMinutes(-1));

        Assert.Throws<InvalidOperationException>(() => enrollment.Confirm(now));
    }

    [Fact]
    public void WaitlistEntry_CanOnlyBePromotedOnce()
    {
        var entry = new ClassCourseWaitlistEntry(
            Guid.NewGuid(),
            Guid.NewGuid(),
            Guid.NewGuid(),
            DateTimeOffset.UtcNow);
        entry.Promote(DateTimeOffset.UtcNow);

        Assert.Equal(WaitlistStatus.Promoted, entry.Status);
        Assert.Throws<InvalidOperationException>(() => entry.Promote(DateTimeOffset.UtcNow));
    }
}
