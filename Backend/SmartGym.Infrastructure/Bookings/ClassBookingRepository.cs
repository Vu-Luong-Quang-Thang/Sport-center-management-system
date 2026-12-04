using System.Data;
using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Bookings;
using SmartGym.Domain.Bookings;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Bookings;

public sealed class ClassBookingRepository(SmartGymDbContext db) : IClassBookingRepository
{
    public Task<Guid?> GetClassSportIdAsync(Guid classId, CancellationToken cancellationToken) =>
        db.Classes.AsNoTracking()
            .Where(x => x.Id == classId)
            .Select(x => (Guid?)x.SportId)
            .SingleOrDefaultAsync(cancellationToken);

    public async Task<bool> HasScheduleConflictAsync(
        Guid memberId,
        Guid classId,
        CancellationToken cancellationToken)
    {
        var target = await db.Classes.AsNoTracking()
            .Where(x => x.Id == classId)
            .Select(x => new { x.ScheduleTime, x.DurationMinutes })
            .SingleOrDefaultAsync(cancellationToken);
        if (target is null)
            return false;

        var targetEnd = target.ScheduleTime.AddMinutes(target.DurationMinutes);
        return await (
            from booking in db.ClassBookings.AsNoTracking()
            join groupClass in db.Classes.AsNoTracking() on booking.ClassId equals groupClass.Id
            where booking.UserId == memberId &&
                  booking.ClassId != classId &&
                  (booking.Status == BookingStatus.Pending || booking.Status == BookingStatus.Confirmed) &&
                  groupClass.Status &&
                  groupClass.ApprovalStatus == "approved" &&
                  groupClass.ScheduleTime < targetEnd &&
                  groupClass.ScheduleTime.AddMinutes(groupClass.DurationMinutes) > target.ScheduleTime
            select booking.Id)
        .AnyAsync(cancellationToken);
    }

    public async Task<BookingResult> BookAsync(
        Guid memberId,
        Guid classId,
        Guid? subscriptionId,
        CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        await LockMemberAsync(memberId, cancellationToken);
        var groupClass = await LockClassAsync(classId, cancellationToken);
        if (groupClass is null)
            return new BookingResult(BookingOutcome.ClassNotFound, classId);

        var existing = await db.ClassBookings.SingleOrDefaultAsync(
            x => x.UserId == memberId && x.ClassId == classId,
            cancellationToken);
        if (existing is not null)
        {
            if (existing.Status is BookingStatus.Pending or BookingStatus.Confirmed)
                return new BookingResult(BookingOutcome.AlreadyBooked, classId, existing.Id);
            if (existing.Status == BookingStatus.Waiting)
                return new BookingResult(BookingOutcome.AlreadyWaitlisted, classId, existing.Id);
        }

        if (!groupClass.IsBookable)
            return new BookingResult(BookingOutcome.ClassUnavailable, classId);

        BookingOutcome outcome;
        ClassBooking booking;
        if (groupClass.HasAvailableSeat)
        {
            groupClass.ReserveSeat();
            outcome = BookingOutcome.Confirmed;
            booking = ReuseOrCreate(existing, memberId, classId, subscriptionId, BookingStatus.Confirmed);
        }
        else
        {
            outcome = BookingOutcome.Waitlisted;
            booking = ReuseOrCreate(existing, memberId, classId, subscriptionId, BookingStatus.Waiting);
        }

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return new BookingResult(outcome, classId, booking.Id);
    }

    public async Task<BookingResult> CancelAsync(
        Guid memberId,
        Guid classId,
        CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        await LockMemberAsync(memberId, cancellationToken);
        var groupClass = await LockClassAsync(classId, cancellationToken);
        if (groupClass is null)
            return new BookingResult(BookingOutcome.ClassNotFound, classId);

        var booking = await db.ClassBookings.SingleOrDefaultAsync(
            x => x.UserId == memberId && x.ClassId == classId &&
                 (x.Status == BookingStatus.Pending || x.Status == BookingStatus.Confirmed || x.Status == BookingStatus.Waiting),
            cancellationToken);
        if (booking is null)
            return new BookingResult(BookingOutcome.BookingNotFound, classId);

        var occupiedSeat = booking.OccupiesSeat;
        booking.Cancel(DateTimeOffset.UtcNow);
        Guid? promotedMemberId = null;
        if (occupiedSeat)
        {
            groupClass.ReleaseSeat();
            promotedMemberId = await PromoteFirstWaitingAsync(groupClass, cancellationToken);
        }

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return new BookingResult(BookingOutcome.Cancelled, classId, booking.Id, promotedMemberId);
    }

    private ClassBooking ReuseOrCreate(
        ClassBooking? existing,
        Guid memberId,
        Guid classId,
        Guid? subscriptionId,
        BookingStatus status)
    {
        if (existing is null)
        {
            var created = new ClassBooking(
                Guid.NewGuid(), memberId, classId, subscriptionId, status, DateTimeOffset.UtcNow);
            db.ClassBookings.Add(created);
            return created;
        }

        if (status == BookingStatus.Confirmed)
            existing.Confirm();
        else
            db.Entry(existing).Property(x => x.Status).CurrentValue = BookingStatus.Waiting;
        db.Entry(existing).Property(x => x.SubscriptionId).CurrentValue = subscriptionId;
        db.Entry(existing).Property(x => x.CreatedAt).CurrentValue = DateTimeOffset.UtcNow;
        return existing;
    }

    private async Task<Guid?> PromoteFirstWaitingAsync(
        GroupClass groupClass,
        CancellationToken cancellationToken)
    {
        if (!groupClass.HasAvailableSeat)
            return null;

        var next = await db.ClassBookings
            .Where(x => x.ClassId == groupClass.Id && x.Status == BookingStatus.Waiting)
            .OrderBy(x => x.CreatedAt)
            .ThenBy(x => x.Id)
            .FirstOrDefaultAsync(cancellationToken);
        if (next is null)
            return null;

        next.Confirm();
        groupClass.ReserveSeat();
        return next.UserId;
    }

    private Task<GroupClass?> LockClassAsync(Guid classId, CancellationToken cancellationToken) =>
        db.Classes
            .FromSqlInterpolated($"SELECT * FROM classes WHERE id = {classId} FOR UPDATE")
            .SingleOrDefaultAsync(cancellationToken);

    private Task LockMemberAsync(Guid memberId, CancellationToken cancellationToken) =>
        db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({memberId.ToString()}::text, 0))",
            cancellationToken);
}
