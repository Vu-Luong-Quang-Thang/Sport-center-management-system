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

    public Task<bool> EmailInUseAsync(string email, Guid exceptUserId, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = email.Trim().ToLowerInvariant();
        return dbContext.Users.AnyAsync(
            user => user.Id != exceptUserId && user.Email != null && user.Email.ToLower() == normalizedEmail,
            cancellationToken);
    }

    public Task<bool> PhoneInUseAsync(string phoneNumber, Guid exceptUserId, CancellationToken cancellationToken = default) =>
        dbContext.Users.AnyAsync(user => user.Id != exceptUserId && user.PhoneNumber == phoneNumber, cancellationToken);

    public Task<Role?> GetRoleByNameAsync(string roleName, CancellationToken cancellationToken = default) =>
        dbContext.Roles.FirstOrDefaultAsync(role => role.Name == roleName, cancellationToken);

    public async Task AddAsync(User user, CancellationToken cancellationToken = default)
    {
        await dbContext.Users.AddAsync(user, cancellationToken);
        dbContext.AuditLogs.Add(new AuditLog
        {
            ActorId = currentUser.UserId,
            Action = "user.created",
            EntityType = "user",
            EntityId = user.Id,
            NewValue = JsonSerializer.Serialize(new { role = user.Role?.Name })
        });
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var originalAutoDetect = dbContext.ChangeTracker.AutoDetectChangesEnabled;
        dbContext.ChangeTracker.AutoDetectChangesEnabled = false;
        try
        {
            foreach (var userEntry in dbContext.ChangeTracker.Entries<User>()
                .Where(e => e.State != EntityState.Added && e.State != EntityState.Deleted)
                .ToArray())
            {
                if (userEntry.Entity.Coach is { } coach && dbContext.Entry(coach).State == EntityState.Detached)
                    dbContext.Add(coach);
                if (userEntry.Entity.CoachProfile is { } profile && dbContext.Entry(profile).State == EntityState.Detached)
                    dbContext.Add(profile);
            }
        }
        finally
        {
            dbContext.ChangeTracker.AutoDetectChangesEnabled = originalAutoDetect;
        }

        foreach (var entry in dbContext.ChangeTracker.Entries<User>().Where(x => x.State == EntityState.Modified))
        {
            var roleId = entry.Property(x => x.RoleId);
            if (roleId.IsModified && !Equals(roleId.OriginalValue, roleId.CurrentValue))
                dbContext.AuditLogs.Add(CreateAudit(entry.Entity.Id, "user.role_changed", roleId.OriginalValue, roleId.CurrentValue));

            var status = entry.Property(x => x.Status);
            if (status.IsModified && !Equals(status.OriginalValue, status.CurrentValue))
                dbContext.AuditLogs.Add(CreateAudit(entry.Entity.Id, "user.status_changed", status.OriginalValue, status.CurrentValue));

            var profileFields = entry.Properties
                .Where(property => property.IsModified && property.Metadata.Name is nameof(User.FullName)
                    or nameof(User.Email) or nameof(User.PhoneNumber) or nameof(User.AvatarUrl)
                    or nameof(User.DateOfBirth) or nameof(User.Gender) or nameof(User.EmergencyContact)
                    or nameof(User.Address) or nameof(User.TrainingGoal) or nameof(User.TrainingLevel))
                .Select(property => property.Metadata.Name)
                .ToArray();
            if (profileFields.Length > 0)
                dbContext.AuditLogs.Add(CreateAudit(entry.Entity.Id, "user.profile_updated", null,
                    JsonSerializer.Serialize(new { fields = profileFields })));
        }

        foreach (var entry in dbContext.ChangeTracker.Entries<CoachProfile>().Where(x => x.State == EntityState.Modified))
        {
            var changedFields = entry.Properties.Where(property => property.IsModified)
                .Select(property => property.Metadata.Name).ToArray();
            if (changedFields.Length > 0)
                dbContext.AuditLogs.Add(CreateAudit(entry.Entity.UserId, "coach.profile_updated", null,
                    JsonSerializer.Serialize(new { fields = changedFields })));
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private AuditLog CreateAudit(Guid userId, string action, object? oldValue, object? newValue) => new()
    {
        ActorId = currentUser.UserId,
        Action = action,
        EntityType = "user",
        EntityId = userId,
        OldValue = JsonSerializer.Serialize(oldValue),
        NewValue = JsonSerializer.Serialize(newValue)
    };

    private IQueryable<User> QueryUsers() => dbContext.Users
        .Include(user => user.Role)
        .Include(user => user.Coach)
        .Include(user => user.CoachProfile);
}
