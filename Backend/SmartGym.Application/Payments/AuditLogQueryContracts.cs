using SmartGym.Application.Common.Models;

namespace SmartGym.Application.Payments;

public sealed record AuditLogQuery(
    string? EntityType = null,
    string? Action = null,
    Guid? ActorId = null,
    DateTime? From = null,
    DateTime? To = null,
    int Page = 1,
    int PageSize = 20);

public sealed record AuditLogItem(
    Guid Id,
    Guid? ActorId,
    string? ActorName,
    string? ActorEmail,
    string Action,
    string EntityType,
    Guid? EntityId,
    string? OldValue,
    string? NewValue,
    string? IpAddress,
    DateTime CreatedAtUtc);

public interface IAuditLogReader
{
    Task<PagedResult<AuditLogItem>> ListAsync(AuditLogQuery query, CancellationToken cancellationToken = default);
}

