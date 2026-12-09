using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Common;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Reports;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Reports;

public sealed class ClassReportReader(SmartGymDbContext db) : IClassReportReader, IClassReportRepository
{
    private const string UnassignedSportLabel = "Chưa phân môn";
    private const string UnassignedFacilityLabel = "Chưa gán cơ sở";

    public async Task<ClassReportSummary> GetAsync(
        DateTime fromUtc,
        DateTime toUtc,
        CancellationToken cancellationToken = default)
    {
        var normalizedFrom = EnsureUtc(fromUtc);
        var normalizedTo = EnsureUtc(toUtc);

        if (normalizedTo <= normalizedFrom)
        {
            throw new ValidationException("Thời điểm kết thúc (to) phải sau thời điểm bắt đầu (from).");
        }

        var records = await GetClassesInRangeAsync(normalizedFrom, normalizedTo, cancellationToken);
        var fromDate = DateOnly.FromDateTime(CenterTime.ToLocal(normalizedFrom));
        var toDate = DateOnly.FromDateTime(CenterTime.ToLocal(normalizedTo.AddTicks(-1)));

        return ClassReportAggregator.BuildSummary(
            normalizedFrom,
            normalizedTo,
            fromDate,
            toDate,
            DateTimeOffset.UtcNow,
            new ClassReportFilters(null, null, null, null),
            records);
    }

    public async Task<IReadOnlyList<ClassReportRecord>> GetClassesInRangeAsync(
        DateTime fromUtc,
        DateTime toUtc,
        CancellationToken cancellationToken = default)
    {
        var fromOffset = new DateTimeOffset(EnsureUtc(fromUtc), TimeSpan.Zero);
        var toOffset = new DateTimeOffset(EnsureUtc(toUtc), TimeSpan.Zero);

        var rows = await (
            from c in db.Classes.AsNoTracking()
            where c.ScheduleTime >= fromOffset && c.ScheduleTime < toOffset
            join sport in db.Sports.AsNoTracking() on c.SportId equals sport.Id into sportGroup
            from sport in sportGroup.DefaultIfEmpty()
            join facility in db.Facilities.AsNoTracking() on c.FacilityId equals facility.Id into facilityGroup
            from facility in facilityGroup.DefaultIfEmpty()
            select new
            {
                c.Id,
                c.ClassName,
                c.SportId,
                SportName = sport != null ? sport.Name : UnassignedSportLabel,
                c.FacilityId,
                FacilityName = facility != null ? facility.Name : UnassignedFacilityLabel,
                c.Room,
                c.CoachId,
                c.ScheduleTime,
                c.DurationMinutes,
                c.Capacity,
                c.CurrentEnrolled,
                c.Status,
                c.ApprovalStatus
            }).ToListAsync(cancellationToken);

        if (rows.Count == 0)
        {
            return [];
        }

        var coachIds = rows
            .Where(x => x.CoachId.HasValue)
            .Select(x => x.CoachId!.Value)
            .Distinct()
            .ToList();

        var coachNames = coachIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await (
                from coach in db.Coaches.AsNoTracking()
                where coachIds.Contains(coach.Id)
                join user in db.Users.AsNoTracking() on coach.UserId equals user.Id into userGroup
                from user in userGroup.DefaultIfEmpty()
                where user != null
                select new { coach.Id, user.FullName })
                .ToDictionaryAsync(x => x.Id, x => x.FullName, cancellationToken);

        return rows.Select(x => new ClassReportRecord(
            ClassId: x.Id,
            ClassName: x.ClassName,
            SportId: x.SportId,
            SportName: x.SportName,
            FacilityId: x.FacilityId,
            FacilityName: x.FacilityName,
            Room: x.Room,
            CoachId: x.CoachId,
            CoachName: x.CoachId is { } cid && coachNames.TryGetValue(cid, out var coachName) ? coachName : null,
            ScheduleTimeUtc: x.ScheduleTime,
            DurationMinutes: x.DurationMinutes,
            Capacity: x.Capacity,
            CurrentEnrolled: x.CurrentEnrolled,
            Status: x.Status,
            ApprovalStatus: x.ApprovalStatus)).ToArray();
    }

    private static DateTime EnsureUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };
}
