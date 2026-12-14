using System.Text.Json;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Common.Models;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Domain.Enums;

namespace SmartGym.Application.Payments;

public sealed class PaymentService(IPaymentRepository repository, ICurrentUserService currentUser) : IPaymentService
{
    public async Task<InvoiceItem> CreateForSubscriptionAsync(Guid subscriptionId, CancellationToken cancellationToken = default)
    {
        var actorId = RequireAuthenticatedUser();
        var subscription = await repository.GetSubscriptionAsync(subscriptionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đăng ký gói tập.");

        EnsureOwnerOrFrontDesk(subscription.UserId);

        if (!string.Equals(subscription.PaymentStatus, SubscriptionPaymentStatuses.Pending, StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Chỉ đăng ký gói tập đang ở trạng thái 'pending' mới có thể lập hóa đơn.");

        var existing = await repository.GetActiveBySubscriptionAsync(subscriptionId, cancellationToken);
        if (existing is not null)
        {
            if (string.Equals(existing.Status, InvoiceStatuses.Completed, StringComparison.OrdinalIgnoreCase))
                throw new ConflictException("Đăng ký gói tập này đã có hóa đơn thanh toán hoàn tất.");

            return Map(existing, subscription.User?.FullName, subscription.User?.MemberCode, subscription.Package?.Name);
        }

        var nowUtc = DateTime.UtcNow;
        var invoiceType = ResolveInvoiceType(subscription.ChangeType);
        var subscriptionQuantity = Math.Max(1, subscription.Quantity);
        var lineQuantity = string.Equals(invoiceType, InvoiceTypes.Upgrade, StringComparison.OrdinalIgnoreCase)
            ? 1
            : subscriptionQuantity;
        var unitPrice = lineQuantity > 1
            ? Math.Round(subscription.TotalAmount / lineQuantity, 2, MidpointRounding.AwayFromZero)
            : subscription.TotalAmount;
        var lineDescription = BuildLineDescription(subscription, subscriptionQuantity);
        var invoice = new Invoice(
            Guid.NewGuid(),
            subscription.UserId,
            subscription.Id,
            subscription.TotalAmount,
            nowUtc,
            createdBy: actorId,
            facilityId: subscription.FacilityId,
            invoiceType: invoiceType);

        var lineItem = new InvoiceLineItem(
            Guid.NewGuid(),
            invoice.Id,
            quantity: lineQuantity,
            unitPrice: unitPrice,
            description: lineDescription);
        var audit = new AuditLog
        {
            ActorId = actorId,
            Action = "invoice.created",
            EntityType = "invoice",
            EntityId = invoice.Id,
            NewValue = JsonSerializer.Serialize(new
            {
                invoice.InvoiceNumber,
                invoice.InvoiceType,
                invoice.SubscriptionId,
                invoice.UserId,
                invoice.TotalAmount,
                invoice.Status
            })
        };

        await repository.AddAsync(invoice, lineItem, audit, cancellationToken);
        return Map(invoice, subscription.User?.FullName, subscription.User?.MemberCode, subscription.Package?.Name);
    }

    public async Task<InvoiceItem> CollectAsync(Guid invoiceId, string paymentMethod, string? note, CancellationToken cancellationToken = default)
    {
        var collectorId = RequireFrontDesk();
        var normalizedMethod = paymentMethod?.Trim().ToLowerInvariant();
        if (!PaymentMethods.IsSupported(normalizedMethod))
            throw new ValidationException("Phương thức thanh toán chỉ được là 'cash' hoặc 'bank_transfer'.");

        var invoice = await repository.CollectAndActivateAsync(
            invoiceId,
            normalizedMethod!,
            collectorId,
            note,
            gatewayReference: null,
            DateTime.UtcNow,
            cancellationToken);

        return Map(invoice);
    }

    public async Task<InvoiceItem> ConfirmOnlineAsync(
        Guid invoiceId,
        decimal gatewayAmount,
        string paymentMethod,
        string gatewayReference,
        DateTime paidAtUtc,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(gatewayReference))
            throw new ValidationException("Thiếu mã giao dịch từ cổng thanh toán.");

        var normalizedMethod = paymentMethod?.Trim().ToLowerInvariant();
        if (!PaymentMethods.IsSupported(normalizedMethod))
            throw new ValidationException("Phương thức thanh toán online không hợp lệ.");

        var pending = await repository.GetByIdAsync(invoiceId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hóa đơn.");

        if (pending.TotalAmount != gatewayAmount)
            throw new ConflictException("Số tiền từ cổng thanh toán không khớp với số tiền trên hóa đơn.");

        var invoice = await repository.CollectAndActivateAsync(
            invoiceId,
            normalizedMethod!,
            collectorId: null,
            note: "Xác nhận thanh toán tự động qua cổng VNPay",
            gatewayReference: gatewayReference.Trim(),
            paidAtUtc,
            cancellationToken);

        return Map(invoice);
    }

    public async Task<InvoiceItem> CancelAsync(Guid invoiceId, string? reason, CancellationToken cancellationToken = default)
    {
        var actorId = RequireAuthenticatedUser();
        var existing = await repository.GetByIdAsync(invoiceId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hóa đơn.");

        EnsureOwnerOrFrontDesk(existing.UserId);

        if (string.Equals(existing.Status, InvoiceStatuses.Completed, StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Không thể hủy hóa đơn đã thanh toán hoàn tất.");

        var cancelled = await repository.CancelAsync(invoiceId, actorId, reason, cancellationToken);
        return Map(cancelled);
    }

    public async Task<InvoiceItem?> GetAsync(Guid invoiceId, CancellationToken cancellationToken = default)
    {
        var invoice = await repository.GetByIdAsync(invoiceId, cancellationToken);
        if (invoice is null)
            return null;

        EnsureOwnerOrFrontDesk(invoice.UserId);
        return Map(invoice);
    }

    public async Task<InvoiceReceiptData?> GetReceiptAsync(Guid invoiceId, CancellationToken cancellationToken = default)
    {
        var invoice = await repository.GetByIdAsync(invoiceId, cancellationToken);
        if (invoice is null)
            return null;

        EnsureOwnerOrFrontDesk(invoice.UserId);
        return await repository.GetReceiptAsync(invoiceId, cancellationToken);
    }

    public async Task<IReadOnlyList<InvoiceItem>> GetForUserAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        EnsureOwnerOrFrontDesk(userId);
        return await repository.GetByUserAsync(userId, cancellationToken);
    }

    public Task<PagedResult<InvoiceItem>> ListAsync(InvoiceListQuery query, CancellationToken cancellationToken = default)
    {
        RequireFrontDesk();
        ArgumentNullException.ThrowIfNull(query);

        var page = query.Page < 1 ? 1 : query.Page;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;
        var to = query.To;
        if (query.From is { } fromDate
            && to is { } toDate
            && fromDate.Kind == DateTimeKind.Unspecified
            && toDate.Kind == DateTimeKind.Unspecified
            && fromDate.TimeOfDay == TimeSpan.Zero
            && toDate.TimeOfDay == TimeSpan.Zero
            && fromDate.Date == toDate.Date)
        {
            // Date-only query values are Vietnam-local calendar dates; keep the end exclusive.
            to = toDate.Date.AddDays(1);
        }

        var fromUtc = NormalizeBoundaryToUtc(query.From);
        var toUtc = NormalizeBoundaryToUtc(to);

        if (fromUtc is not null && toUtc is not null && toUtc <= fromUtc)
            throw new ValidationException("Thời điểm kết thúc (to) phải sau thời điểm bắt đầu (from).");

        var normalizedStatus = string.IsNullOrWhiteSpace(query.Status)
            ? null
            : query.Status.Trim().ToLowerInvariant();

        var sanitized = query with { Status = normalizedStatus, Page = page, PageSize = pageSize };
        return repository.ListAsync(sanitized, fromUtc, toUtc, cancellationToken);
    }

    public Task<IReadOnlyList<PendingSubscriptionItem>> GetPendingSubscriptionsAsync(
        Guid? userId = null,
        CancellationToken cancellationToken = default)
    {
        if (userId is { } targetUserId)
            EnsureOwnerOrFrontDesk(targetUserId);
        else
            RequireFrontDesk();

        return repository.GetPendingSubscriptionsAsync(userId, cancellationToken);
    }

    private Guid RequireAuthenticatedUser()
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
            throw new UnauthorizedAppException("Bạn cần đăng nhập để thực hiện thao tác này.");

        return currentUser.UserId.Value;
    }

    private Guid RequireFrontDesk()
    {
        var userId = RequireAuthenticatedUser();
        if (!IsFrontDeskOrManager())
            throw new ForbiddenException("Chỉ lễ tân hoặc quản lý trung tâm được phép thực hiện thao tác thu tiền.");

        return userId;
    }

    private void EnsureOwnerOrFrontDesk(Guid? ownerId)
    {
        var userId = RequireAuthenticatedUser();
        if (userId != ownerId && !IsFrontDeskOrManager())
            throw new ForbiddenException("Bạn không có quyền truy cập hóa đơn hoặc đăng ký của hội viên khác.");
    }

    private bool IsFrontDeskOrManager() =>
        RoleNames.TryParseUserRole(currentUser.Role, out var role)
        && role is UserRole.Receptionist or UserRole.CenterManager;

    private static DateTime? NormalizeBoundaryToUtc(DateTime? value)
    {
        if (value is null)
            return null;

        return value.Value.Kind switch
        {
            DateTimeKind.Utc => value.Value,
            DateTimeKind.Local => value.Value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value.Value.AddHours(-7), DateTimeKind.Utc)
        };
    }

    private static string ResolveInvoiceType(string? changeType) =>
        SubscriptionChangeTypes.Normalize(changeType) switch
        {
            SubscriptionChangeTypes.Upgrade => InvoiceTypes.Upgrade,
            SubscriptionChangeTypes.Renew => InvoiceTypes.Renew,
            SubscriptionChangeTypes.Downgrade => InvoiceTypes.Downgrade,
            _ => InvoiceTypes.Membership
        };

    private static string BuildLineDescription(Subscription subscription, int quantity)
    {
        var pkgName = !string.IsNullOrWhiteSpace(subscription.Package?.Name)
            ? subscription.Package.Name.Trim()
            : !string.IsNullOrWhiteSpace(subscription.PackageId)
                ? subscription.PackageId.Trim()
                : "Gói hội viên";

        var periodLabel = string.Equals(subscription.BillingPeriod, "yearly", StringComparison.OrdinalIgnoreCase)
            ? "Gói năm"
            : "Gói tháng";

        var description = string.Equals(subscription.ChangeType, SubscriptionChangeTypes.Upgrade, StringComparison.OrdinalIgnoreCase)
            ? $"Nâng cấp {pkgName} ({periodLabel} × {quantity}): giá gói mới {subscription.TotalAmount + subscription.CreditApplied:N0} đ - giá trị còn lại {subscription.CreditApplied:N0} đ"
            : $"Gói {pkgName} ({periodLabel} × {quantity})";

        return description.Length <= 300 ? description : description[..300];
    }

    private static InvoiceItem Map(
        Invoice invoice,
        string? memberName = null,
        string? memberCode = null,
        string? packageName = null) => new(
        invoice.Id,
        invoice.InvoiceNumber,
        invoice.UserId,
        invoice.SubscriptionId,
        invoice.TotalAmount,
        invoice.Status,
        invoice.PaymentMethod,
        invoice.CreatedAt,
        invoice.PaidAt,
        invoice.CollectedByUserId,
        invoice.GatewayTransactionReference,
        invoice.Note,
        memberName,
        memberCode,
        packageName,
        invoice.InvoiceType);
}
