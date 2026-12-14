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

        var existingSubs = await subscriptions.GetByUserIdAsync(userId, cancellationToken);
        if (existingSubs.Any(x =>
            string.Equals(x.PackageId, package.Id, StringComparison.OrdinalIgnoreCase)
            && SubscriptionLifecycleRules.IsStatus(x, SubscriptionPaymentStatuses.Pending)))
        {
            throw new ConflictException("Bạn đã có một yêu cầu đăng ký đang chờ thanh toán cho gói này.");
        }

        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        var activeSame = existingSubs
            .Where(x => string.Equals(x.PackageId, package.Id, StringComparison.OrdinalIgnoreCase)
                && SubscriptionLifecycleRules.IsStatus(x, SubscriptionPaymentStatuses.Completed)
                && x.EndDate.Date >= today)
            .OrderByDescending(x => x.EndDate)
            .FirstOrDefault();
        var startDate = activeSame is not null ? activeSame.EndDate.Date.AddDays(1) : today;

        var subscription = SubscriptionFactory.Create(
            package,
            userId,
            request.BillingPeriod,
            request.PaymentMethod,
            startDate,
            request.Quantity,
            SubscriptionChangeTypes.New);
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
        var renewal = SubscriptionFactory.Create(
            package,
            current.UserId,
            request.BillingPeriod,
            request.PaymentMethod,
            startsAt,
            request.Quantity,
            SubscriptionChangeTypes.Renew);
        renewal.Sports = package.Sports.Select(x => new SubscriptionSport
        {
            SubscriptionId = renewal.Id,
            SportId = x.SportId
        }).ToList();
        renewal.Package = package;

        await subscriptions.AddAsync(renewal, cancellationToken);
        return Map(renewal);
    }

    public async Task<UpgradePreviewResponse> PreviewUpgradeAsync(
        Guid subscriptionId,
        UpgradePreviewRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var current = await subscriptions.GetByIdAsync(subscriptionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đăng ký.");
        EnsureCanManage(current.UserId);

        var today = CenterTime.ToLocal(DateTime.UtcNow).Date;
        if (!SubscriptionLifecycleRules.IsStatus(current, SubscriptionPaymentStatuses.Completed)
            || current.EndDate.Date < today)
        {
            throw new ConflictException("Chỉ đăng ký đã thanh toán và còn hiệu lực mới có thể nâng cấp.");
        }

        if (string.IsNullOrWhiteSpace(request.TargetPackageId))
            throw new ArgumentException("Vui lòng chọn gói đích để nâng cấp.");

        var targetPackage = await packages.GetByIdAsync(request.TargetPackageId.Trim(), cancellationToken: cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói đích hoặc gói đã ngừng mở bán.");

        if (string.Equals(targetPackage.Id, current.PackageId, StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Gói đích phải khác gói hiện tại. Vui lòng sử dụng tính năng gia hạn nếu muốn kéo dài cùng gói.");

        var currentPackage = current.Package
            ?? (!string.IsNullOrWhiteSpace(current.PackageId)
                ? await packages.GetByIdAsync(current.PackageId, includeInactive: true, cancellationToken: cancellationToken)
                : null);
        var currentTierRank = currentPackage?.TierRank ?? 0;
        var currentPackageName = currentPackage?.Name ?? current.PackageId ?? "Gói hiện tại";

        var totalDays = Math.Max(1, (current.EndDate.Date - current.StartDate.Date).Days + 1);
        var usedDays = Math.Clamp((today - current.StartDate.Date).Days + 1, 0, totalDays);
        var remainingDays = Math.Max(0, totalDays - usedDays);
        var usedValue = Math.Round(current.TotalAmount * usedDays / totalDays, 0, MidpointRounding.AwayFromZero);
        var creditApplied = Math.Max(0m, current.TotalAmount - usedValue);

        var quote = SubscriptionFactory.Quote(targetPackage, request.BillingPeriod, request.Quantity);
        if (targetPackage.TierRank < currentTierRank)
            throw new ConflictException("Không hỗ trợ hạ cấp qua tính năng nâng cấp gói. Vui lòng chọn gói có hạng cao hơn.");
        if (targetPackage.TierRank == currentTierRank && quote.NetAmount <= creditApplied)
            throw new ConflictException("Gói đích cùng hạng phải có giá trị lớn hơn phần còn lại của gói hiện tại.");

        var amountDue = Math.Max(0m, quote.NetAmount - creditApplied);
        var newStartDate = today;
        var newEndDate = today.AddMonths(quote.Months);

        return new UpgradePreviewResponse(
            current.Id,
            currentPackageName,
            targetPackage.Id,
            targetPackage.Name,
            quote.Period,
            quote.Quantity,
            totalDays,
            usedDays,
            remainingDays,
            current.TotalAmount,
            usedValue,
            creditApplied,
            quote.GrossAmount,
            quote.DiscountAmount,
            quote.NetAmount,
            amountDue,
            newStartDate,
            newEndDate);
    }

    public async Task<SubscriptionResponse> UpgradeAsync(
        Guid subscriptionId,
        UpgradeSubscriptionRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var method = SubscriptionFactory.ValidatePaymentMethod(request.PaymentMethod);
        var preview = await PreviewUpgradeAsync(
            subscriptionId,
            new UpgradePreviewRequest(request.TargetPackageId, request.BillingPeriod, request.Quantity),
            cancellationToken);

        var current = await subscriptions.GetByIdAsync(subscriptionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đăng ký.");
        var targetPackage = await packages.GetByIdAsync(preview.TargetPackageId, cancellationToken: cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói đích hoặc gói đã ngừng mở bán.");

        var userSubs = await subscriptions.GetByUserIdAsync(current.UserId, cancellationToken);
        if (userSubs.Any(x =>
            x.PreviousSubscriptionId == current.Id
            && SubscriptionLifecycleRules.IsStatus(x, SubscriptionPaymentStatuses.Pending)))
        {
            throw new ConflictException("Đăng ký này đang có một yêu cầu nâng cấp chờ thanh toán.");
        }

        var upgraded = SubscriptionFactory.Create(
            targetPackage,
            current.UserId,
            preview.BillingPeriod,
            method,
            preview.NewStartDate,
            preview.Quantity,
            SubscriptionChangeTypes.Upgrade);
        upgraded.PreviousSubscriptionId = current.Id;
        upgraded.CreditApplied = preview.CreditApplied;
        upgraded.TotalAmount = preview.AmountDue;
        upgraded.EndDate = preview.NewEndDate;
        upgraded.Sports = targetPackage.Sports.Select(x => new SubscriptionSport
        {
            SubscriptionId = upgraded.Id,
            SportId = x.SportId
        }).ToList();
        upgraded.Package = targetPackage;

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
            subscription.PaymentMethod,
            subscription.PaymentStatus,
            subscription.StartDate,
            subscription.EndDate,
            subscription.AutoRenew,
            SubscriptionLifecycleRules.IsStatus(subscription, SubscriptionPaymentStatuses.Completed)
                && subscription.StartDate.Date <= today
                && subscription.EndDate.Date >= today,
            subscription.Quantity,
            subscription.ChangeType,
            subscription.CreditApplied);
    }
}
