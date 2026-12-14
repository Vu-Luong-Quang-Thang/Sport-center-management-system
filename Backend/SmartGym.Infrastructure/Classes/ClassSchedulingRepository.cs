using System.Data;
using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Classes;
using SmartGym.Domain.Bookings;
using SmartGym.Domain.Constants;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Classes;

public sealed class ClassSchedulingRepository(SmartGymDbContext db) : IClassSchedulingRepository
{
    public async Task<IReadOnlyList<GroupClass>> QueryClassesAsync(
        ClassQueryFilter filter,
        bool onlyActiveApprovedFuture,
        CancellationToken cancellationToken = default)
    {
        var query = db.Classes.AsNoTracking().AsQueryable();

        if (filter.SportId.HasValue)
            query = query.Where(x => x.SportId == filter.SportId.Value);

        if (filter.FacilityId.HasValue)
            query = query.Where(x => x.FacilityId == filter.FacilityId.Value);

        if (filter.CoachId.HasValue)
            query = query.Where(x => x.CoachId == filter.CoachId.Value);

        if (filter.RoomId.HasValue)
            query = query.Where(x => x.RoomId == filter.RoomId.Value);

        if (!string.IsNullOrWhiteSpace(filter.ClassType))
        {
            var normalizedClassType = ClassTypes.Normalize(filter.ClassType);
            query = query.Where(x => x.ClassType == normalizedClassType);
        }

        if (filter.From.HasValue)
        {
            var fromUtc = filter.From.Value.ToUniversalTime();
            query = query.Where(x => x.ScheduleTime >= fromUtc);
        }

        if (filter.To.HasValue)
        {
            var toUtc = filter.To.Value.ToUniversalTime();
            query = query.Where(x => x.ScheduleTime <= toUtc);
        }

        if (!string.IsNullOrWhiteSpace(filter.Level))
        {
            var normalizedLevel = TrainingLevels.TryResolveCanonical(filter.Level)
                ?? filter.Level.Trim().ToLowerInvariant();
            query = query.Where(x => x.Level != null && x.Level.ToLower() == normalizedLevel);
        }

        if (!string.IsNullOrWhiteSpace(filter.Room))
        {
            var normalizedRoom = filter.Room.Trim().ToLowerInvariant();
            query = query.Where(x => x.Room != null && x.Room.ToLower() == normalizedRoom);
        }

        if (onlyActiveApprovedFuture)
        {
            var nowUtc = DateTimeOffset.UtcNow;
            query = query.Where(x =>
                x.Status &&
                x.ApprovalStatus == "approved" &&
                x.ScheduleTime > nowUtc);
        }
        else
        {
            if (filter.Status.HasValue)
                query = query.Where(x => x.Status == filter.Status.Value);

            if (!string.IsNullOrWhiteSpace(filter.ApprovalStatus))
            {
                var normalizedApproval = filter.ApprovalStatus.Trim().ToLowerInvariant();
                query = query.Where(x => x.ApprovalStatus == normalizedApproval);
            }
        }

        return await query
            .OrderBy(x => x.ScheduleTime)
            .ToListAsync(cancellationToken);
    }

    public Task<GroupClass?> GetByIdAsync(Guid classId, CancellationToken cancellationToken = default) =>
        db.Classes.SingleOrDefaultAsync(x => x.Id == classId, cancellationToken);

    public Task<GroupClass?> GetByIdForUpdateAsync(Guid classId, CancellationToken cancellationToken = default)
    {
        if (db.Database.IsRelational())
        {
            return db.Classes
                .FromSqlInterpolated($"SELECT * FROM classes WHERE id = {classId} FOR UPDATE")
                .SingleOrDefaultAsync(cancellationToken);
        }

        return db.Classes.SingleOrDefaultAsync(x => x.Id == classId, cancellationToken);
    }

    public async Task<IReadOnlyList<GroupClass>> GetByCoachIdAsync(
        Guid coachId,
        string? approvalStatus = null,
        CancellationToken cancellationToken = default)
    {
        var query = db.Classes.AsNoTracking()
            .Where(x => x.CoachId == coachId);

        if (!string.IsNullOrWhiteSpace(approvalStatus))
        {
            var normalized = approvalStatus.Trim().ToLowerInvariant();
            query = query.Where(x => x.ApprovalStatus.ToLower() == normalized);
        }

        return await query
            .OrderByDescending(x => x.ScheduleTime)
            .ToListAsync(cancellationToken);
    }

    public Task<IReadOnlyList<GroupClass>> GetApprovedActiveClassesInRangeAsync(
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        Guid? coachId,
        Guid? facilityId,
        Guid? excludeClassId = null,
        CancellationToken cancellationToken = default) =>
        GetBlockingClassesInRangeAsync(
            fromUtc,
            toUtc,
            coachId,
            facilityId,
            roomId: null,
            excludeClassId,
            includePending: false,
            cancellationToken);

    public async Task<IReadOnlyList<GroupClass>> GetBlockingClassesInRangeAsync(
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        Guid? coachId,
        Guid? facilityId,
        Guid? roomId = null,
        Guid? excludeClassId = null,
        bool includePending = false,
        CancellationToken cancellationToken = default)
    {
        var start = fromUtc.ToUniversalTime();
        var end = toUtc.ToUniversalTime();

        var query = db.Classes.AsNoTracking()
            .Where(x =>
                x.Status &&
                x.ScheduleTime >= start &&
                x.ScheduleTime < end);

        query = includePending
            ? query.Where(x => x.ApprovalStatus == "approved" || x.ApprovalStatus == "pending")
            : query.Where(x => x.ApprovalStatus == "approved");

        if (excludeClassId.HasValue)
            query = query.Where(x => x.Id != excludeClassId.Value);

        if (coachId.HasValue && roomId.HasValue)
        {
            query = facilityId.HasValue
                ? query.Where(x =>
                    x.CoachId == coachId.Value ||
                    x.RoomId == roomId.Value ||
                    (x.RoomId == null && x.FacilityId == facilityId.Value))
                : query.Where(x => x.CoachId == coachId.Value || x.RoomId == roomId.Value);
        }
        else if (coachId.HasValue && facilityId.HasValue)
        {
            query = query.Where(x => x.CoachId == coachId.Value || x.FacilityId == facilityId.Value);
        }
        else if (coachId.HasValue)
        {
            query = query.Where(x => x.CoachId == coachId.Value);
        }
        else if (roomId.HasValue)
        {
            query = facilityId.HasValue
                ? query.Where(x => x.RoomId == roomId.Value || (x.RoomId == null && x.FacilityId == facilityId.Value))
                : query.Where(x => x.RoomId == roomId.Value);
        }
        else if (facilityId.HasValue)
        {
            query = query.Where(x => x.FacilityId == facilityId.Value);
        }

        return await query
            .OrderBy(x => x.ScheduleTime)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Guid>> GetActiveBookedUserIdsAsync(
        Guid classId,
        CancellationToken cancellationToken = default) =>
        await db.ClassBookings.AsNoTracking()
            .Where(x => x.ClassId == classId &&
                        (x.Status == BookingStatus.Pending ||
                         x.Status == BookingStatus.Confirmed ||
                         x.Status == BookingStatus.Waiting))
            .Select(x => x.UserId)
            .Distinct()
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<ClassBooking>> GetActiveBookingsForClassAsync(
        Guid classId,
        CancellationToken cancellationToken = default) =>
        await db.ClassBookings
            .Where(x => x.ClassId == classId &&
                        (x.Status == BookingStatus.Pending ||
                         x.Status == BookingStatus.Confirmed ||
                         x.Status == BookingStatus.Waiting))
            .ToListAsync(cancellationToken);

    public async Task AddRangeAsync(
        IReadOnlyCollection<GroupClass> classes,
        CancellationToken cancellationToken = default)
    {
        await db.Classes.AddRangeAsync(classes, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveAsync(GroupClass groupClass, CancellationToken cancellationToken = default)
    {
        db.Classes.Remove(groupClass);
        await db.SaveChangesAsync(cancellationToken);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        db.SaveChangesAsync(cancellationToken);

    public async Task<TResult> ExecuteInTransactionAsync<TResult>(
        Func<CancellationToken, Task<TResult>> action,
        CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational())
            return await action(cancellationToken);

        await using var transaction = await db.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken);

        try
        {
            var result = await action(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return result;
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public Task AcquireSchedulingLocksAsync(
        IReadOnlyCollection<Guid> coachIds,
        IReadOnlyCollection<Guid> facilityIds,
        CancellationToken cancellationToken = default) =>
        AcquireSchedulingLocksAsync(coachIds, facilityIds, [], cancellationToken);

    public async Task AcquireSchedulingLocksAsync(
        IReadOnlyCollection<Guid> coachIds,
        IReadOnlyCollection<Guid> facilityIds,
        IReadOnlyCollection<Guid> roomIds,
        CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational())
            return;

        var lockKeys = coachIds
            .Where(id => id != Guid.Empty)
            .Distinct()
            .Select(id => $"coach:{id}")
            .Concat(facilityIds
                .Where(id => id != Guid.Empty)
                .Distinct()
                .Select(id => $"facility:{id}"))
            .Concat(roomIds
                .Where(id => id != Guid.Empty)
                .Distinct()
                .Select(id => $"room:{id}"))
            .OrderBy(key => key, StringComparer.Ordinal)
            .ToArray();

        foreach (var lockKey in lockKeys)
        {
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT pg_advisory_xact_lock(hashtextextended({lockKey}::text, 0))",
                cancellationToken);
        }
    }
}
