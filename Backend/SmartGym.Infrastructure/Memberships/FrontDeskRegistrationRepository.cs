using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Memberships;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Memberships;

public sealed class FrontDeskRegistrationRepository(SmartGymDbContext dbContext) : IFrontDeskRegistrationRepository
{
    public async Task RegisterAtomicallyAsync(
        User user,
        Subscription subscription,
        AuditLog auditLog,
        CancellationToken cancellationToken = default)
    {
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var packageIsAvailable = await dbContext.Packages
                .AnyAsync(x => x.Id == subscription.PackageId && x.Status, cancellationToken);
            if (!packageIsAvailable)
                throw new ConflictException("Gói đã ngừng mở bán trong lúc đăng ký.");

            if (user.Email is not null && await dbContext.Users.AnyAsync(
                    x => x.Email != null && x.Email.ToLower() == user.Email.ToLower(), cancellationToken))
                throw new ConflictException("Email đã được sử dụng.");
            if (await dbContext.Users.AnyAsync(x => x.PhoneNumber == user.PhoneNumber, cancellationToken))
                throw new ConflictException("Số điện thoại đã được sử dụng.");
            if (await dbContext.Users.AnyAsync(x => x.MemberCode == user.MemberCode, cancellationToken))
                throw new ConflictException("Member code bị trùng; vui lòng thử lại.");

            dbContext.Users.Add(user);
            dbContext.Subscriptions.Add(subscription);
            dbContext.AuditLogs.Add(auditLog);
            await dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }
}
