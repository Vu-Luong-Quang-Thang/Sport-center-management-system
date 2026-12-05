using System.Data;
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

    public async Task<Guid?> FindCoachIdByUserIdAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (!dbContext.Database.IsRelational())
        {
            return null;
        }

        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;

        try
        {
            if (shouldClose)
            {
                await connection.OpenAsync(cancellationToken);
            }

            await using var command = connection.CreateCommand();
            command.CommandText = "SELECT id FROM public.coaches WHERE user_id = @userId LIMIT 1;";

            var parameter = command.CreateParameter();
            parameter.ParameterName = "@userId";
            parameter.Value = userId;
            command.Parameters.Add(parameter);

            var scalar = await command.ExecuteScalarAsync(cancellationToken);
            return scalar is Guid coachId ? coachId : null;
        }
        catch
        {
            return null;
        }
        finally
        {
            if (shouldClose && connection.State == ConnectionState.Open)
            {
                await connection.CloseAsync();
            }
        }
    }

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
