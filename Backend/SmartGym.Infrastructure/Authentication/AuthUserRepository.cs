using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Auth;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Authentication;

public sealed class AuthUserRepository(SmartGymDbContext dbContext) : IAuthUserRepository
{
    public Task<bool> EmailExistsAsync(
        string normalizedEmail,
        CancellationToken cancellationToken = default) =>
        dbContext.Users
            .AsNoTracking()
            .AnyAsync(u => u.Email != null && u.Email.ToLower() == normalizedEmail, cancellationToken);

    public Task<bool> PhoneNumberExistsAsync(
        string normalizedPhone,
        CancellationToken cancellationToken = default) =>
        dbContext.Users
            .AsNoTracking()
            .AnyAsync(u => u.PhoneNumber == normalizedPhone, cancellationToken);

    public Task<User?> GetByEmailWithRoleAsync(
        string normalizedEmail,
        CancellationToken cancellationToken = default) =>
        dbContext.Users
            .AsNoTracking()
            .Include(u => u.Role)
            .FirstOrDefaultAsync(
                u => u.Email != null && u.Email.ToLower() == normalizedEmail,
                cancellationToken);

    public Task<User?> GetByIdWithRoleAsync(
        Guid userId,
        CancellationToken cancellationToken = default) =>
        dbContext.Users
            .AsNoTracking()
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);

    public Task<User?> GetTrackedByIdAsync(
        Guid userId,
        CancellationToken cancellationToken = default) =>
        dbContext.Users
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);

    public Task<User?> GetTrackedByEmailAsync(
        string normalizedEmail,
        CancellationToken cancellationToken = default) =>
        dbContext.Users
            .FirstOrDefaultAsync(
                u => u.Email != null && u.Email.ToLower() == normalizedEmail,
                cancellationToken);

    public Task<Role?> GetRoleByNameAsync(
        string roleName,
        CancellationToken cancellationToken = default)
    {
        var normalized = roleName.Trim().ToLowerInvariant();
        return dbContext.Roles
            .FirstOrDefaultAsync(r => r.Name.ToLower() == normalized, cancellationToken);
    }

    public Task<Guid?> FindCoachIdByUserIdAsync(
        Guid userId,
        CancellationToken cancellationToken = default) =>
        dbContext.Coaches
            .AsNoTracking()
            .Where(c => c.UserId == userId)
            .Select(c => (Guid?)c.Id)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task AddUserAsync(User user, CancellationToken cancellationToken = default)
    {
        if (user.Role is not null && dbContext.Entry(user.Role).State == EntityState.Detached)
        {
            dbContext.Attach(user.Role);
        }

        await dbContext.Users.AddAsync(user, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        dbContext.SaveChangesAsync(cancellationToken);
}
