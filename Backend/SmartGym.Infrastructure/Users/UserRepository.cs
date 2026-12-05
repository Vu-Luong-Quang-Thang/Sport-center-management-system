using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Users;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Users;

public sealed class UserRepository(SmartGymDbContext dbContext, ICurrentUserService currentUser) : IUserRepository
{
    public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        QueryUsers().FirstOrDefaultAsync(user => user.Id == id, cancellationToken);

    public async Task<IReadOnlyList<User>> GetDirectoryAsync(CancellationToken cancellationToken = default) =>
        await QueryUsers().OrderBy(user => user.FullName).ToListAsync(cancellationToken);

    public Task<bool> EmailInUseAsync(string email, Guid exceptUserId, CancellationToken cancellationToken = default) =>
        dbContext.Users.AnyAsync(user => user.Id != exceptUserId && user.Email != null && user.Email.ToLower() == email, cancellationToken);

    public Task<bool> PhoneInUseAsync(string phoneNumber, Guid exceptUserId, CancellationToken cancellationToken = default) =>
        dbContext.Users.AnyAsync(user => user.Id != exceptUserId && user.PhoneNumber == phoneNumber, cancellationToken);

    public Task<Role?> GetRoleByNameAsync(string roleName, CancellationToken cancellationToken = default) =>
        dbContext.Roles.FirstOrDefaultAsync(role => role.Name == roleName, cancellationToken);

    public async Task SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        foreach (var entry in dbContext.ChangeTracker.Entries<User>().Where(x => x.State == EntityState.Modified))
        {
            var roleId = entry.Property(x => x.RoleId);
            if (roleId.IsModified && !Equals(roleId.OriginalValue, roleId.CurrentValue))
                dbContext.AuditLogs.Add(CreateAudit(entry.Entity.Id, "user.role_changed", new { oldValue = roleId.OriginalValue, newValue = roleId.CurrentValue }));

            var status = entry.Property(x => x.Status);
            if (status.IsModified && !Equals(status.OriginalValue, status.CurrentValue))
                dbContext.AuditLogs.Add(CreateAudit(entry.Entity.Id, "user.status_changed", new { oldValue = status.OriginalValue, newValue = status.CurrentValue }));
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private AuditLog CreateAudit(Guid userId, string action, object details) => new()
    {
        ActorUserId = currentUser.UserId,
        Action = action,
        EntityType = "user",
        EntityId = userId.ToString("D"),
        Details = JsonSerializer.Serialize(details)
    };

    private IQueryable<User> QueryUsers() => dbContext.Users
        .Include(user => user.Role)
        .Include(user => user.Coach)
        .Include(user => user.CoachProfile);
}
