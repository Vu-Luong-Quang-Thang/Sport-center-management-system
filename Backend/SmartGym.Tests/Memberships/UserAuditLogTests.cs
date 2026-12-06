using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;
using SmartGym.Infrastructure.Users;

namespace SmartGym.Tests.Memberships;

public sealed class UserAuditLogTests
{
    [Fact]
    public async Task SaveChangesAsync_WhenRoleOrStatusChangesWritesAuditInSameContext()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"user-audit-{Guid.NewGuid()}")
            .Options;
        await using var db = new SmartGymDbContext(options);
        var actorId = Guid.NewGuid();
        var user = new User
        {
            FullName = "Member",
            Status = true,
            RoleId = Guid.NewGuid()
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var repository = new UserRepository(db, new FakeCurrentUserService(actorId, RoleNames.CenterManager));
        var tracked = await repository.GetByIdAsync(user.Id);
        Assert.NotNull(tracked);
        tracked.Status = false;
        tracked.RoleId = Guid.NewGuid();

        await repository.SaveChangesAsync();

        var auditLogs = await db.AuditLogs.OrderBy(x => x.Action).ToListAsync();
        Assert.Equal(2, auditLogs.Count);
        Assert.All(auditLogs, log => Assert.Equal(actorId, log.ActorId));
        Assert.Contains(auditLogs, log => log.Action == "user.role_changed");
        Assert.Contains(auditLogs, log => log.Action == "user.status_changed");
        Assert.All(auditLogs, log => Assert.Equal(user.Id, log.EntityId));
        Assert.Contains(auditLogs, log => log.OldValue is not null && log.NewValue is not null);
    }

    private sealed class FakeCurrentUserService(Guid? userId, string role) : ICurrentUserService
    {
        public Guid? UserId { get; } = userId;
        public string? Email => null;
        public string? Role { get; } = role;
        public bool IsAuthenticated => UserId.HasValue;
    }
}
