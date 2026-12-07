using SmartGym.Domain.Entities;

namespace SmartGym.Application.Users;

public interface IUserRepository
{
    Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<User>> GetDirectoryAsync(CancellationToken cancellationToken = default);
    Task<bool> EmailInUseAsync(string email, Guid exceptUserId, CancellationToken cancellationToken = default);
    Task<bool> PhoneInUseAsync(string phoneNumber, Guid exceptUserId, CancellationToken cancellationToken = default);
    Task<Role?> GetRoleByNameAsync(string roleName, CancellationToken cancellationToken = default);
    Task AddAsync(User user, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
