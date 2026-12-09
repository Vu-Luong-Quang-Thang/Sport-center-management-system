using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Payments;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Payments;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Payments;

public sealed class AuditLogReaderTests
{
    [Fact]
    public async Task ListAsync_filters_by_entity_action_actor_and_paginates_with_actor_info()
    {
        using var db = CreateDb();
        var manager = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Nguyễn Quản Lý",
            Email = "manager@smartgym.local"
        };
        var receptionist = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Trần Lễ Tân",
            Email = "receptionist@smartgym.local"
        };

        db.Users.AddRange(manager, receptionist);
        db.AuditLogs.AddRange(
            new AuditLog
            {
                Id = Guid.NewGuid(),
                ActorId = receptionist.Id,
                Action = "invoice.collected",
                EntityType = "invoice",
                EntityId = Guid.NewGuid(),
                NewValue = "{\"status\":\"completed\"}",
                CreatedAt = new DateTime(2026, 12, 8, 2, 0, 0, DateTimeKind.Utc)
            },
            new AuditLog
            {
                Id = Guid.NewGuid(),
                ActorId = manager.Id,
                Action = "subscription.suspended",
                EntityType = "subscription",
                EntityId = Guid.NewGuid(),
                NewValue = "{\"paymentStatus\":\"suspended\"}",
                CreatedAt = new DateTime(2026, 12, 8, 3, 0, 0, DateTimeKind.Utc)
            },
            new AuditLog
            {
                Id = Guid.NewGuid(),
                ActorId = null,
                Action = "invoice.online_confirmed",
                EntityType = "invoice",
                EntityId = Guid.NewGuid(),
                NewValue = "{\"status\":\"completed\"}",
                CreatedAt = new DateTime(2026, 12, 8, 4, 0, 0, DateTimeKind.Utc)
            });
        await db.SaveChangesAsync();

        var reader = new AuditLogReader(db);

        var invoiceLogs = await reader.ListAsync(new AuditLogQuery(EntityType: "invoice", Page: 1, PageSize: 10));
        Assert.Equal(2, invoiceLogs.TotalCount);
        Assert.Equal("invoice.online_confirmed", invoiceLogs.Items[0].Action);
        Assert.Null(invoiceLogs.Items[0].ActorName);
        Assert.Equal("Trần Lễ Tân", invoiceLogs.Items[1].ActorName);
        Assert.Equal("receptionist@smartgym.local", invoiceLogs.Items[1].ActorEmail);

        var filtered = await reader.ListAsync(new AuditLogQuery(
            EntityType: "invoice",
            Action: "collected",
            ActorId: receptionist.Id));
        Assert.Single(filtered.Items);
        Assert.Equal("invoice.collected", filtered.Items[0].Action);
    }

    [Fact]
    public async Task ListAsync_rejects_invalid_date_range()
    {
        using var db = CreateDb();
        var reader = new AuditLogReader(db);
        var time = new DateTime(2026, 12, 8, 0, 0, 0, DateTimeKind.Utc);

        await Assert.ThrowsAsync<ValidationException>(() =>
            reader.ListAsync(new AuditLogQuery(From: time, To: time)));
    }

    private static SmartGymDbContext CreateDb() =>
        new(new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"audit-log-reader-{Guid.NewGuid()}")
            .Options);
}

