using System.Text.Json;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Memberships;

public sealed class SubscriptionService(
    ISubscriptionRepository subscriptions,
    IPackageRepository packages,
    IAuditLogWriter auditLogs,
    ICurrentUserService currentUser) : ISubscriptionService
{
    public async Task<IReadOnlyList<SubscriptionResponse>> GetMySubscriptionsAsync(CancellationToken cancellationToken = default)
    {
        var userId = RequireUserId();
        var items = await subscriptions.GetByUserIdAsync(userId, cancellationToken);
        return items.Select(Map).ToArray();
    }

    public async Task<SubscriptionResponse> SubscribeAsync(SubscriptionWriteRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var userId = RequireUserId();
        var package = await packages.GetByIdAsync(request.PackageId, cancellationToken: cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói hoặc gói đã ngừng mở bán.");
        var subscription = SubscriptionFactory.Create(package, userId, request.BillingPeriod, request.PaymentMethod, DateTime.UtcNow.Date);
        subscription.Sports = package.Sports.Select(x => new SubscriptionSport
        {
            SubscriptionId = subscription.Id,
            SportId = x.SportId
        }).ToList();

        await subscriptions.AddAsync(subscription, cancellationToken);
        subscription.Package = package;
        return Map(subscription);
    }

    public async Task<SubscriptionResponse> RenewAsync(Guid subscriptionId, SubscriptionRenewalRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var current = await subscriptions.GetByIdAsync(subscriptionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đăng ký.");
        EnsureCanManage(current.UserId);
        if (!string.Equals(current.PaymentStatus, "completed", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Chỉ đăng ký đã thanh toán mới được gia hạn.");
        if (string.IsNullOrWhiteSpace(current.PackageId))
            throw new ConflictException("Đăng ký không còn package để gia hạn.");

        var package = await packages.GetByIdAsync(current.PackageId, cancellationToken: cancellationToken)
            ?? throw new ConflictException("Package đã ngừng mở bán nên không thể gia hạn.");
        var today = DateTime.UtcNow.Date;
        var startsAt = current.EndDate.Date > today ? current.EndDate.Date : today;
        var renewal = SubscriptionFactory.Create(package, current.UserId, request.BillingPeriod, request.PaymentMethod, startsAt);
        renewal.Sports = package.Sports.Select(x => new SubscriptionSport
        {
            SubscriptionId = renewal.Id,
            SportId = x.SportId
        }).ToList();
        renewal.Package = package;

        await subscriptions.AddAsync(renewal, cancellationToken);
        return Map(renewal);
    }

    public async Task<SubscriptionResponse> CancelAsync(Guid subscriptionId, CancellationToken cancellationToken = default)
    {
        var subscription = await subscriptions.GetByIdAsync(subscriptionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đăng ký.");
        EnsureCanManage(subscription.UserId);

        var today = DateTime.UtcNow.Date;
        if (subscription.EndDate.Date >= today)
        {
            var oldValue = JsonSerializer.Serialize(new
            {
                paymentStatus = subscription.PaymentStatus,
                endDate = subscription.EndDate
            });
            subscription.EndDate = today.AddDays(-1);
            subscription.PaymentStatus = "cancelled";
            subscription.AutoRenew = false;
            auditLogs.Add(new AuditLog
            {
                ActorId = currentUser.UserId,
                Action = "subscription.cancelled",
                EntityType = "subscription",
                EntityId = subscription.Id,
                OldValue = oldValue,
                NewValue = JsonSerializer.Serialize(new
                {
                    paymentStatus = subscription.PaymentStatus,
                    endDate = subscription.EndDate
                })
            });
            await subscriptions.SaveChangesAsync(cancellationToken);
        }

        return Map(subscription);
    }

    private Guid RequireUserId() => currentUser.UserId
        ?? throw new UnauthorizedAppException("Không xác định được tài khoản hiện tại.");

    private void EnsureCanManage(Guid ownerId)
    {
        if (currentUser.UserId == ownerId) return;
        if (string.Equals(currentUser.Role, RoleNames.CenterManager, StringComparison.OrdinalIgnoreCase)
            || string.Equals(currentUser.Role, RoleNames.Receptionist, StringComparison.OrdinalIgnoreCase)) return;
        throw new ForbiddenException("Không có quyền thao tác đăng ký của người dùng khác.");
    }

    private static SubscriptionResponse Map(Subscription subscription) => new(
        subscription.Id,
        subscription.UserId,
        subscription.PackageId,
        subscription.Package?.Name,
        subscription.BillingPeriod,
        subscription.TotalAmount,
        subscription.PaymentMethod,
        subscription.PaymentStatus,
        subscription.StartDate,
        subscription.EndDate,
        subscription.AutoRenew,
        string.Equals(subscription.PaymentStatus, "completed", StringComparison.OrdinalIgnoreCase)
            && subscription.EndDate.Date >= DateTime.UtcNow.Date);
}
