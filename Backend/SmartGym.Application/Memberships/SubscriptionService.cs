using System.Text.Json;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Domain.Enums;
using SmartGym.Application.Users;

namespace SmartGym.Application.Memberships;

public sealed class SubscriptionService(
    ISubscriptionRepository subscriptions,
    IPackageRepository packages,
    IUserRepository users,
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
        if (!RoleNames.TryParseUserRole(currentUser.Role, out var role) || role != UserRole.Member)
            throw new ForbiddenException("Chỉ hội viên được phép tự đăng ký gói tập.");

        var user = await users.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản hiện tại.");
        if (!user.Status)
            throw new ForbiddenException("Tài khoản đã bị vô hiệu hóa nên không thể đăng ký gói tập.");

        var package = await packages.GetByIdAsync(request.PackageId, cancellationToken: cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói hoặc gói đã ngừng mở bán.");
        var subscription = SubscriptionFactory.Create(package, userId, request.BillingPeriod, request.PaymentMethod, CenterTime.ToLocal(DateTime.UtcNow).Date, request.Quantity);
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
        var isRenewable = SubscriptionLifecycleRules.IsStatus(current, SubscriptionPaymentStatuses.Completed)
            || SubscriptionLifecycleRules.IsStatus(current, SubscriptionPaymentStatuses.Expired);
        if (!isRenewable)
            throw new ConflictException("Chỉ đăng ký đã thanh toán hoặc đã hết hạn mới được gia hạn; đăng ký tạm ngưng/hủy không thể gia hạn.");
        if (string.IsNullOrWhiteSpace(current.PackageId))
            throw new ConflictException("Đăng ký không còn package để gia hạn.");

        var package = await packages.GetByIdAsync(current.PackageId, cancellationToken: cancellationToken)
            ?? throw new ConflictException("Package đã ngừng mở bán nên không thể gia hạn.");
        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        var startsAt = current.EndDate.Date > today ? current.EndDate.Date : today;
        var renewal = SubscriptionFactory.Create(package, current.UserId, request.BillingPeriod, request.PaymentMethod, startsAt, request.Quantity, SubscriptionChangeTypes.Renew, current.Id);
        renewal.Sports = package.Sports.Select(x => new SubscriptionSport
        {
            SubscriptionId = renewal.Id,
            SportId = x.SportId
        }).ToList();
        renewal.Package = package;

        await subscriptions.AddAsync(renewal, cancellationToken);
        return Map(renewal);
    }

    public async Task<SubscriptionResponse> UpgradeAsync(Guid subscriptionId, SubscriptionUpgradeRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var current = await subscriptions.GetByIdAsync(subscriptionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đăng ký cần nâng cấp.");
        EnsureCanManage(current.UserId);

        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        if (!SubscriptionLifecycleRules.CanSuspend(current, today))
            throw new ConflictException("Chỉ đăng ký đã thanh toán và còn hiệu lực mới được nâng cấp.");
        if (current.Package is null)
            throw new ConflictException("Không thể xác định gói hiện tại để tính giá trị còn lại.");

        var target = await packages.GetByIdAsync(request.PackageId, cancellationToken: cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói nâng cấp hoặc gói đã ngừng mở bán.");
        if (target.TierRank <= current.Package.TierRank)
            throw new ConflictException("Gói được chọn phải có cấp độ cao hơn gói hiện tại.");

        var quote = SubscriptionFactory.ValidateAndQuote(target, request.BillingPeriod, request.PaymentMethod, request.Quantity);
        var totalDays = Math.Max(1, (current.EndDate.Date - current.StartDate.Date).Days + 1);
        var remainingDays = Math.Clamp((current.EndDate.Date - today).Days + 1, 0, totalDays);
        var credit = decimal.Round(current.TotalAmount * remainingDays / totalDays, 2, MidpointRounding.AwayFromZero);
        if (credit >= quote.Amount)
            throw new ConflictException("Giá trị còn lại của gói hiện tại lớn hơn hoặc bằng giá gói mới; cần chọn chu kỳ nâng cấp dài hơn.");

        var upgraded = SubscriptionFactory.Create(
            target,
            current.UserId,
            request.BillingPeriod,
            request.PaymentMethod,
            today,
            request.Quantity,
            SubscriptionChangeTypes.Upgrade,
            current.Id,
            credit);
        upgraded.Sports = target.Sports.Select(x => new SubscriptionSport
        {
            SubscriptionId = upgraded.Id,
            SportId = x.SportId
        }).ToList();
        upgraded.Package = target;
        AddAudit(RequireUserId(), upgraded, "subscription.upgrade_requested", new
        {
            previousSubscriptionId = current.Id,
            previousPackageId = current.PackageId,
            targetPackageId = target.Id,
            creditApplied = credit,
            totalAmount = upgraded.TotalAmount
        });
        await subscriptions.AddAsync(upgraded, cancellationToken);
        return Map(upgraded);
    }

    public async Task<SubscriptionResponse> SuspendAsync(Guid subscriptionId, CancellationToken cancellationToken = default)
    {
        var actorId = RequireCenterManager();
        var subscription = await subscriptions.GetByIdAsync(subscriptionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đăng ký.");

        if (SubscriptionLifecycleRules.IsStatus(subscription, SubscriptionPaymentStatuses.Suspended))
            return Map(subscription);
        if (!SubscriptionLifecycleRules.CanSuspend(subscription, CenterTime.ToLocal(DateTime.UtcNow).Date))
            throw new ConflictException("Chỉ đăng ký đã thanh toán và còn hiệu lực mới được tạm ngưng.");

        var previous = Snapshot(subscription);
        subscription.PaymentStatus = SubscriptionPaymentStatuses.Suspended;
        AddAudit(actorId, subscription, "subscription.suspended", previous);
        await subscriptions.SaveChangesAsync(cancellationToken);

        return Map(subscription);
    }

    public async Task<SubscriptionResponse> ReactivateAsync(Guid subscriptionId, CancellationToken cancellationToken = default)
    {
        var actorId = RequireCenterManager();
        var subscription = await subscriptions.GetByIdAsync(subscriptionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đăng ký.");

        if (!SubscriptionLifecycleRules.CanReactivate(subscription, CenterTime.ToLocal(DateTime.UtcNow).Date))
            throw new ConflictException("Chỉ đăng ký đang tạm ngưng và còn hạn mới được kích hoạt lại.");

        var previous = Snapshot(subscription);
        subscription.PaymentStatus = SubscriptionPaymentStatuses.Completed;
        AddAudit(actorId, subscription, "subscription.reactivated", previous);
        await subscriptions.SaveChangesAsync(cancellationToken);

        return Map(subscription);
    }

    public async Task<SubscriptionResponse> CancelAsync(Guid subscriptionId, CancellationToken cancellationToken = default)
    {
        var subscription = await subscriptions.GetByIdAsync(subscriptionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đăng ký.");
        EnsureCanManage(subscription.UserId);

        if (SubscriptionLifecycleRules.IsStatus(subscription, SubscriptionPaymentStatuses.Cancelled))
            return Map(subscription);

        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        if (SubscriptionLifecycleRules.IsStatus(subscription, SubscriptionPaymentStatuses.Expired)
            || subscription.EndDate.Date < today)
        {
            // Leave an ended subscription untouched; the expiry worker owns expiration transitions.
            return Map(subscription);
        }

        var canCancel = SubscriptionLifecycleRules.IsStatus(subscription, SubscriptionPaymentStatuses.Pending)
            || SubscriptionLifecycleRules.IsStatus(subscription, SubscriptionPaymentStatuses.Completed)
            || SubscriptionLifecycleRules.IsStatus(subscription, SubscriptionPaymentStatuses.Suspended);
        if (!canCancel)
            throw new ConflictException("Trạng thái đăng ký hiện tại không thể hủy.");

        var actorId = currentUser.UserId
            ?? throw new UnauthorizedAppException("Không xác định được tài khoản hiện tại.");
        var previous = Snapshot(subscription);
        var wasPending = SubscriptionLifecycleRules.IsStatus(subscription, SubscriptionPaymentStatuses.Pending);
        subscription.EndDate = today.AddDays(-1);
        subscription.PaymentStatus = SubscriptionPaymentStatuses.Cancelled;
        subscription.AutoRenew = false;
        AddAudit(actorId, subscription, "subscription.cancelled", previous);
        if (wasPending)
            await subscriptions.CancelPendingInvoicesAsync(subscription.Id, actorId, cancellationToken);
        await subscriptions.SaveChangesAsync(cancellationToken);

        return Map(subscription);
    }

    private Guid RequireUserId() => currentUser.UserId
        ?? throw new UnauthorizedAppException("Không xác định được tài khoản hiện tại.");

    private Guid RequireCenterManager()
    {
        var userId = RequireUserId();
        if (!RoleNames.TryParseUserRole(currentUser.Role, out var role) || role != UserRole.CenterManager)
            throw new ForbiddenException("Chỉ quản lý trung tâm được phép tạm ngưng hoặc kích hoạt lại đăng ký.");
        return userId;
    }

    private void EnsureCanManage(Guid ownerId)
    {
        if (currentUser.UserId == ownerId) return;
        if (RoleNames.TryParseUserRole(currentUser.Role, out var role)
            && role is UserRole.CenterManager or UserRole.Receptionist) return;
        throw new ForbiddenException("Không có quyền thao tác đăng ký của người dùng khác.");
    }

    private void AddAudit(Guid actorId, Subscription subscription, string action, object previousState) =>
        auditLogs.Add(new AuditLog
        {
            ActorId = actorId,
            Action = action,
            EntityType = "subscription",
            EntityId = subscription.Id,
            OldValue = JsonSerializer.Serialize(previousState),
            NewValue = JsonSerializer.Serialize(Snapshot(subscription))
        });

    private static object Snapshot(Subscription subscription) => new
    {
        paymentStatus = subscription.PaymentStatus,
        startDate = subscription.StartDate,
        endDate = subscription.EndDate,
        autoRenew = subscription.AutoRenew
    };

    private static SubscriptionResponse Map(Subscription subscription)
    {
        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        return new SubscriptionResponse(
            subscription.Id,
            subscription.UserId,
            subscription.PackageId,
            subscription.Package?.Name,
            subscription.BillingPeriod,
            subscription.TotalAmount,
            subscription.Quantity,
            subscription.ChangeType,
            subscription.CreditApplied,
            subscription.PaymentMethod,
            subscription.PaymentStatus,
            subscription.StartDate,
            subscription.EndDate,
            subscription.AutoRenew,
            SubscriptionLifecycleRules.IsStatus(subscription, SubscriptionPaymentStatuses.Completed)
                && subscription.StartDate.Date <= today
                && subscription.EndDate.Date >= today);
    }
}
