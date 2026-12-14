using System.Data;
using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Bookings;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Bookings;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Bookings;

public sealed class ClassBookingRepository(
    SmartGymDbContext db,
    IMembershipAccessReader membershipAccess) : IClassBookingRepository
{
    public Task<ClassSportLookup?> GetClassSportAsync(Guid classId, CancellationToken cancellationToken) =>
        db.Classes.AsNoTracking()
            .Where(x => x.Id == classId)
            .Select(x => new ClassSportLookup(x.SportId))
            .SingleOrDefaultAsync(cancellationToken);

    private async Task<bool> HasScheduleConflictAsync(
        Guid memberId,
        Guid classId,
        CancellationToken cancellationToken)
    {
        var result = await db.Database.SqlQuery<int>($"""
            SELECT CASE WHEN EXISTS (
                SELECT 1
                FROM classes target
                JOIN class_bookings cb ON cb.user_id = {memberId}
                JOIN classes booked_class ON booked_class.id = cb.class_id
                WHERE target.id = {classId}
                  AND cb.class_id <> target.id
                  AND LOWER(CAST(cb.status AS text)) IN ('pending', 'confirmed')
                  AND booked_class.status = TRUE
                  AND LOWER(booked_class.approval_status) = 'approved'
                  AND booked_class.schedule_time < target.schedule_time + make_interval(mins => target.duration_minutes)
                  AND booked_class.schedule_time + make_interval(mins => booked_class.duration_minutes) > target.schedule_time
            ) THEN 1 ELSE 0 END AS "Value"
            """).SingleAsync(cancellationToken);

        return result == 1;
    }

    public async Task<BookingResult> BookAsync(
        Guid memberId,
        Guid classId,
        Guid? subscriptionId,
        CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken);
        await LockMemberAsync(memberId, cancellationToken);
        var groupClass = await LockClassAsync(classId, cancellationToken);
        if (groupClass is null)
            return new BookingResult(BookingOutcome.ClassNotFound, classId);

        if (!groupClass.Status || groupClass.ScheduleTime <= DateTimeOffset.UtcNow)
            return new BookingResult(BookingOutcome.ClassUnavailable, classId);

        if (await HasScheduleConflictAsync(memberId, classId, cancellationToken))
            throw new ConflictException("The class conflicts with the member's current schedule.");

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

        var roomMaxCapacity = await GetRoomMaxCapacityAsync(groupClass, cancellationToken);
        if (groupClass.RoomId.HasValue && roomMaxCapacity is <= 0)
            return new BookingResult(BookingOutcome.ClassUnavailable, classId);

        BookingOutcome outcome;
        ClassBooking booking;
        if (groupClass.HasAvailableSeatWithin(roomMaxCapacity))
        {
            groupClass.ReserveSeatWithin(roomMaxCapacity);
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
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken);
        await LockMemberAsync(memberId, cancellationToken);
        var groupClass = await LockClassAsync(classId, cancellationToken);
        if (groupClass is null)
            return new BookingResult(BookingOutcome.ClassNotFound, classId);

        if (!groupClass.Status || groupClass.ScheduleTime <= DateTimeOffset.UtcNow)
            return new BookingResult(BookingOutcome.ClassUnavailable, classId);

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
            var roomMaxCapacity = await GetRoomMaxCapacityAsync(groupClass, cancellationToken);
            promotedMemberId = await PromoteFirstWaitingAsync(groupClass, roomMaxCapacity, cancellationToken);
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
        int? roomMaxCapacity,
        CancellationToken cancellationToken)
    {
        if (!groupClass.HasAvailableSeatWithin(roomMaxCapacity))
            return null;

        var waiting = await db.ClassBookings
            .Where(x => x.ClassId == groupClass.Id && x.Status == BookingStatus.Waiting)
            .OrderBy(x => x.CreatedAt)
            .ThenBy(x => x.Id)
            .ToListAsync(cancellationToken);

        foreach (var next in waiting)
        {
            if (!await TryLockMemberAsync(next.UserId, cancellationToken))
                continue;

            if (groupClass.SportId is not Guid sportId ||
                !await membershipAccess.HasActiveAccessAsync(
                    next.UserId,
                    sportId,
                    next.SubscriptionId,
                    cancellationToken))
            {
                continue;
            }

            if (await HasScheduleConflictAsync(next.UserId, groupClass.Id, cancellationToken))
                continue;

            next.Confirm();
            groupClass.ReserveSeatWithin(roomMaxCapacity);
            return next.UserId;
        }

        return null;
    }

    private async Task<int?> GetRoomMaxCapacityAsync(
        GroupClass groupClass,
        CancellationToken cancellationToken)
    {
        if (groupClass.RoomId is not Guid roomId)
            return null;

        return await db.Rooms.AsNoTracking()
            .Where(room => room.Id == roomId)
            .Select(room => (int?)(room.Status ? room.MaxCapacity : 0))
            .SingleOrDefaultAsync(cancellationToken) ?? 0;
    }

    private Task<GroupClass?> LockClassAsync(Guid classId, CancellationToken cancellationToken) =>
        db.Classes
            .FromSqlInterpolated($"SELECT * FROM classes WHERE id = {classId} FOR UPDATE")
            .SingleOrDefaultAsync(cancellationToken);

    private Task LockMemberAsync(Guid memberId, CancellationToken cancellationToken) =>
        db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({memberId.ToString()}::text, 0))",
            cancellationToken);

    private Task<bool> TryLockMemberAsync(Guid memberId, CancellationToken cancellationToken) =>
        db.Database.SqlQuery<bool>(
                $"SELECT pg_try_advisory_xact_lock(hashtextextended({memberId.ToString()}::text, 0)) AS \"Value\"")
            .SingleAsync(cancellationToken);
}
