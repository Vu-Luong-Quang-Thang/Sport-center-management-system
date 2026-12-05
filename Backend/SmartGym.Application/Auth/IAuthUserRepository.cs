using SmartGym.Domain.Entities;

namespace SmartGym.Application.Auth;

/// <summary>
/// Persistence port scoped specifically to Authentication &amp; Identity workflows,
/// isolated from Person 2's User/Membership management repositories to prevent merge conflicts.
/// </summary>
public interface IAuthUserRepository
{
    Task<bool> EmailExistsAsync(string normalizedEmail, CancellationToken cancellationToken = default);
    Task<bool> PhoneNumberExistsAsync(string normalizedPhone, CancellationToken cancellationToken = default);
    Task<User?> GetByEmailWithRoleAsync(string normalizedEmail, CancellationToken cancellationToken = default);
    Task<User?> GetByIdWithRoleAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<User?> GetTrackedByIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<User?> GetTrackedByEmailAsync(string normalizedEmail, CancellationToken cancellationToken = default);
    Task<Role?> GetRoleByNameAsync(string roleName, CancellationToken cancellationToken = default);
    Task<Guid?> FindCoachIdByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task AddUserAsync(User user, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
