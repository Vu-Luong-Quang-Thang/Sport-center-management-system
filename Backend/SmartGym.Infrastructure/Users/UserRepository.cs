using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Users;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Users;

public sealed class UserRepository(SmartGymDbContext dbContext) : IUserRepository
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

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        dbContext.SaveChangesAsync(cancellationToken);

    private IQueryable<User> QueryUsers() => dbContext.Users
        .Include(user => user.Role)
        .Include(user => user.Coach)
        .Include(user => user.CoachProfile);
}
