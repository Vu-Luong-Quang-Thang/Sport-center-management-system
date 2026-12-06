using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartGym.Application.Classes;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Classes;

public sealed class ClassNotificationAndAuditWriter(
    SmartGymDbContext db,
    ILogger<ClassNotificationAndAuditWriter> logger) : IClassNotificationAndAuditWriter
{
    public async Task NotifyUsersAsync(
        IReadOnlyCollection<Guid> userIds,
        Guid? senderUserId,
        string title,
        string message,
        string type,
        string targetType,
        Guid targetId,
        CancellationToken cancellationToken = default)
    {
        if (userIds.Count == 0 || !db.Database.IsRelational())
            return;

        try
        {
            foreach (var userId in userIds.Distinct())
            {
                await db.Database.ExecuteSqlInterpolatedAsync($"""
                    INSERT INTO public.notifications
                        (user_id, sender_id, title, message, type, target_type, target_id)
                    VALUES
                        ({userId}, {senderUserId}, {title}, {message}, {type}, {targetType}, {targetId})
                    """,
                    cancellationToken);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Skipped writing user notifications for {TargetType} {TargetId}.", targetType, targetId);
        }
    }

    public async Task NotifyRoleAsync(
        string roleName,
        Guid? senderUserId,
        string title,
        string message,
        string type,
        string targetType,
        Guid targetId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(roleName) || !db.Database.IsRelational())
            return;

        try
        {
            var normalizedRole = roleName.Trim().ToLowerInvariant();
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO public.notifications
                    (user_id, sender_id, title, message, type, target_type, target_id)
                SELECT u.id, {senderUserId}, {title}, {message}, {type}, {targetType}, {targetId}
                FROM public.users u
                INNER JOIN public.roles r ON r.id = u.role_id
                WHERE LOWER(r.name) = {normalizedRole}
                  AND u.status = TRUE
                """,
                cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Skipped writing role notifications to {Role} for {TargetType} {TargetId}.", roleName, targetType, targetId);
        }
    }

    public async Task WriteAuditAsync(
        Guid? actorUserId,
        string action,
        Guid entityId,
        object? oldValue,
        object? newValue,
        CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational())
            return;

        AuditLog? audit = null;
        try
        {
            audit = new AuditLog
            {
                ActorId = actorUserId,
                Action = action,
                EntityType = "class",
                EntityId = entityId,
                OldValue = oldValue is null ? null : JsonSerializer.Serialize(oldValue),
                NewValue = newValue is null ? null : JsonSerializer.Serialize(newValue)
            };

            db.AuditLogs.Add(audit);
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            if (audit is not null)
                db.Entry(audit).State = EntityState.Detached;

            logger.LogWarning(ex, "Skipped writing audit log {Action} for class {ClassId}.", action, entityId);
        }
    }
}
