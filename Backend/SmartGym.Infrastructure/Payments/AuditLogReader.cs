using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Common.Models;
using SmartGym.Application.Payments;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Payments;

public sealed class AuditLogReader(SmartGymDbContext db) : IAuditLogReader
{
    public async Task<PagedResult<AuditLogItem>> ListAsync(AuditLogQuery query, CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(query);

        var page = query.Page < 1 ? 1 : query.Page;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;
        var fromUtc = NormalizeToUtc(query.From);
        var toUtc = NormalizeToUtc(query.To);

        if (fromUtc is not null && toUtc is not null && toUtc <= fromUtc)
            throw new ValidationException("Thời điểm kết thúc (to) phải sau thời điểm bắt đầu (from).");

        var baseQuery =
            from log in db.AuditLogs.AsNoTracking()
            join actor in db.Users.AsNoTracking() on log.ActorId equals actor.Id into actorGroup
            from actor in actorGroup.DefaultIfEmpty()
            select new { log, actor };

        if (!string.IsNullOrWhiteSpace(query.EntityType))
        {
            var entityType = query.EntityType.Trim().ToLowerInvariant();
            baseQuery = baseQuery.Where(x => x.log.EntityType.ToLower() == entityType);
        }

        if (!string.IsNullOrWhiteSpace(query.Action))
        {
            var action = query.Action.Trim().ToLowerInvariant();
            baseQuery = baseQuery.Where(x => x.log.Action.ToLower().Contains(action));
        }

        if (query.ActorId is { } actorId)
            baseQuery = baseQuery.Where(x => x.log.ActorId == actorId);

        if (fromUtc is { } from)
            baseQuery = baseQuery.Where(x => x.log.CreatedAt >= from);

        if (toUtc is { } to)
            baseQuery = baseQuery.Where(x => x.log.CreatedAt < to);

        var totalCount = await baseQuery.CountAsync(ct);
        var rows = await baseQuery
            .OrderByDescending(x => x.log.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new AuditLogItem(
                x.log.Id,
                x.log.ActorId,
                x.actor != null ? x.actor.FullName : null,
                x.actor != null ? x.actor.Email : null,
                x.log.Action,
                x.log.EntityType,
                x.log.EntityId,
                x.log.OldValue,
                x.log.NewValue,
                x.log.IpAddress,
                x.log.CreatedAt))
            .ToListAsync(ct);

        return new PagedResult<AuditLogItem>(rows, totalCount, page, pageSize);
    }

    private static DateTime? NormalizeToUtc(DateTime? value)
    {
        if (value is null)
            return null;

        return value.Value.Kind switch
        {
            DateTimeKind.Utc => value.Value,
            DateTimeKind.Local => value.Value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value.Value.AddHours(-7), DateTimeKind.Utc)
        };
    }
}

