using System.Data;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using SmartGym.Application.Common;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Common.Models;
using SmartGym.Application.Memberships;
using SmartGym.Application.Payments;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Payments;

public sealed class PaymentRepository(SmartGymDbContext db) : IPaymentRepository
{
    public Task<Subscription?> GetSubscriptionAsync(Guid id, CancellationToken ct) =>
        db.Subscriptions.AsNoTracking()
            .Include(x => x.User)
            .Include(x => x.Package)
            .FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<Invoice?> GetByIdAsync(Guid id, CancellationToken ct) =>
        db.Invoices.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);

    public Task<Invoice?> GetActiveBySubscriptionAsync(Guid subscriptionId, CancellationToken ct) =>
        db.Invoices.AsNoTracking()
            .Where(x => x.SubscriptionId == subscriptionId
                && (x.Status == InvoiceStatuses.Pending || x.Status == InvoiceStatuses.Completed))
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<InvoiceItem>> GetByUserAsync(Guid userId, CancellationToken ct)
    {
        var invoices = await db.Invoices.AsNoTracking()
            .Where(x => x.UserId == userId)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(ct);

        return await EnrichAsync(invoices, ct);
    }

    public async Task<PagedResult<InvoiceItem>> ListAsync(
        InvoiceListQuery query,
        DateTime? fromUtc,
        DateTime? toUtc,
        CancellationToken ct)
    {
        var baseQuery = db.Invoices.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Status))
            baseQuery = baseQuery.Where(x => x.Status == query.Status);

        if (query.UserId is { } userId)
            baseQuery = baseQuery.Where(x => x.UserId == userId);

        if (fromUtc is { } from)
            baseQuery = baseQuery.Where(x => x.CreatedAt >= from);

        if (toUtc is { } to)
            baseQuery = baseQuery.Where(x => x.CreatedAt < to);

        var totalCount = await baseQuery.CountAsync(ct);
        var invoices = await baseQuery
            .OrderByDescending(x => x.CreatedAt)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync(ct);

        var items = await EnrichAsync(invoices, ct);
        return new PagedResult<InvoiceItem>(items, totalCount, query.Page, query.PageSize);
    }

    public async Task<IReadOnlyList<PendingSubscriptionItem>> GetPendingSubscriptionsAsync(Guid? userId, CancellationToken ct)
    {
        var subQuery = db.Subscriptions.AsNoTracking()
            .Include(x => x.User)
            .Include(x => x.Package)
            .Where(x => x.PaymentStatus == SubscriptionPaymentStatuses.Pending);

        if (userId is { } targetUserId)
            subQuery = subQuery.Where(x => x.UserId == targetUserId);

        var subs = await subQuery
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(ct);

        if (subs.Count == 0)
            return [];

        var subIds = subs.Select(x => (Guid?)x.Id).ToList();
        var activeInvoices = await db.Invoices.AsNoTracking()
            .Where(x => subIds.Contains(x.SubscriptionId)
                && (x.Status == InvoiceStatuses.Pending || x.Status == InvoiceStatuses.Completed))
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(ct);

        var invoiceBySub = activeInvoices
            .Where(x => x.SubscriptionId.HasValue)
            .GroupBy(x => x.SubscriptionId!.Value)
            .ToDictionary(g => g.Key, g => g.First());

        return subs.Select(s =>
        {
            invoiceBySub.TryGetValue(s.Id, out var inv);
            return new PendingSubscriptionItem(
                s.Id,
                s.UserId,
                s.User?.FullName ?? "Hội viên",
                s.User?.MemberCode,
                s.PackageId,
                s.Package?.Name,
                s.BillingPeriod,
                s.TotalAmount,
                s.PaymentMethod,
                s.StartDate,
                s.EndDate,
                s.CreatedAt,
                inv?.Id,
                inv?.Status);
        }).ToArray();
    }

    public async Task<InvoiceReceiptData?> GetReceiptAsync(Guid invoiceId, CancellationToken ct)
    {
        var invoice = await db.Invoices.AsNoTracking().FirstOrDefaultAsync(x => x.Id == invoiceId, ct);
        if (invoice is null)
            return null;

        var member = invoice.UserId is { } userId
            ? await db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == userId, ct)
            : null;
        var collector = invoice.CollectedByUserId is { } collectorId
            ? await db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == collectorId, ct)
            : null;
        var subscription = invoice.SubscriptionId is { } subId
            ? await db.Subscriptions.AsNoTracking().Include(x => x.Package).FirstOrDefaultAsync(x => x.Id == subId, ct)
            : null;
        var items = await db.InvoiceItems.AsNoTracking()
            .Where(x => x.InvoiceId == invoiceId)
            .OrderBy(x => x.Id)
            .Select(x => new InvoiceLineItemResponse(x.Id, x.Description, x.Quantity, x.UnitPrice, x.Quantity * x.UnitPrice))
            .ToArrayAsync(ct);

        return new InvoiceReceiptData(
            invoice.Id,
            invoice.InvoiceNumber,
            member?.FullName ?? "Hội viên",
            member?.MemberCode,
            subscription?.Package?.Name,
            subscription?.BillingPeriod,
            subscription?.StartDate,
            subscription?.EndDate,
            invoice.TotalAmount,
            invoice.Status,
            invoice.PaymentMethod,
            invoice.CreatedAt,
            invoice.PaidAt,
            collector?.FullName,
            invoice.GatewayTransactionReference,
            invoice.Note,
            items);
    }

    public async Task AddAsync(Invoice invoice, InvoiceLineItem lineItem, AuditLog auditLog, CancellationToken ct)
    {
        db.Invoices.Add(invoice);
        db.InvoiceItems.Add(lineItem);
        db.AuditLogs.Add(auditLog);
        await db.SaveChangesAsync(ct);
    }

    public async Task<Invoice> CollectAndActivateAsync(
        Guid invoiceId,
        string method,
        Guid? collectorId,
        string? note,
        string? gatewayReference,
        DateTime utcNow,
        CancellationToken ct)
    {
        var isRelational = db.Database.IsRelational();
        IDbContextTransaction? transaction = null;

        try
        {
            if (isRelational)
                transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            var invoice = isRelational
                ? await db.Invoices.FromSqlInterpolated($"SELECT * FROM public.invoices WHERE id = {invoiceId} FOR UPDATE")
                    .SingleOrDefaultAsync(ct)
                : await db.Invoices.SingleOrDefaultAsync(x => x.Id == invoiceId, ct);

            if (invoice is null)
                throw new NotFoundException("Không tìm thấy hóa đơn.");

            if (string.Equals(invoice.Status, InvoiceStatuses.Completed, StringComparison.OrdinalIgnoreCase))
            {
                if (!string.IsNullOrWhiteSpace(gatewayReference)
                    && !string.Equals(invoice.GatewayTransactionReference, gatewayReference, StringComparison.Ordinal))
                {
                    throw new ConflictException("Hóa đơn đã được xác nhận thanh toán trước đó bằng giao dịch khác.");
                }

                if (transaction is not null)
                    await transaction.CommitAsync(ct);

                return invoice;
            }

            if (!string.Equals(invoice.Status, InvoiceStatuses.Pending, StringComparison.OrdinalIgnoreCase))
                throw new ConflictException("Chỉ hóa đơn đang ở trạng thái chờ thanh toán mới có thể thu tiền.");

            if (invoice.SubscriptionId is null)
                throw new ConflictException("Hóa đơn không liên kết với đăng ký gói tập nào.");

            var subscription = isRelational
                ? await db.Subscriptions.FromSqlInterpolated($"SELECT * FROM public.subscriptions WHERE id = {invoice.SubscriptionId.Value} FOR UPDATE")
                    .SingleOrDefaultAsync(ct)
                : await db.Subscriptions.SingleOrDefaultAsync(x => x.Id == invoice.SubscriptionId.Value, ct);

            if (subscription is null)
                throw new NotFoundException("Không tìm thấy đăng ký gói tập tương ứng.");

            if (!string.Equals(subscription.PaymentStatus, SubscriptionPaymentStatuses.Pending, StringComparison.OrdinalIgnoreCase))
                throw new ConflictException("Đăng ký gói tập không còn ở trạng thái 'pending' (có thể đã hủy hoặc hết hạn) nên không thể kích hoạt.");

            if (subscription.UserId != invoice.UserId || subscription.TotalAmount != invoice.TotalAmount)
                throw new ConflictException("Hóa đơn không còn khớp với dữ liệu gói tập đã đăng ký.");

            Subscription? previousSubscription = null;
            if (string.Equals(subscription.ChangeType, SubscriptionChangeTypes.Upgrade, StringComparison.OrdinalIgnoreCase))
            {
                if (subscription.PreviousSubscriptionId is not { } previousId || previousId == Guid.Empty)
                    throw new ConflictException("Đăng ký nâng cấp thiếu liên kết tới gói cũ.");

                previousSubscription = isRelational
                    ? await db.Subscriptions
                        .FromSqlInterpolated($"SELECT * FROM public.subscriptions WHERE id = {previousId} FOR UPDATE")
                        .SingleOrDefaultAsync(ct)
                    : await db.Subscriptions
                        .SingleOrDefaultAsync(x => x.Id == previousId, ct);

                if (previousSubscription is null || previousSubscription.UserId != subscription.UserId)
                    throw new ConflictException("Không tìm thấy đăng ký gốc của yêu cầu nâng cấp hoặc gói cũ không thuộc hội viên này.");

                var today = CenterTime.ToLocal(DateTime.SpecifyKind(utcNow, DateTimeKind.Utc)).Date;
                if (!string.Equals(previousSubscription.PaymentStatus, SubscriptionPaymentStatuses.Completed, StringComparison.OrdinalIgnoreCase)
                    || previousSubscription.StartDate.Date > today
                    || previousSubscription.EndDate.Date < today)
                    throw new ConflictException("Gói cũ không còn hiệu lực; yêu cầu nâng cấp không thể được thu tiền.");

                var currentCredit = UpgradeProrationCalculator.Calculate(
                    previousSubscription.TotalAmount,
                    previousSubscription.StartDate,
                    previousSubscription.EndDate,
                    today).Credit;
                if (currentCredit != subscription.CreditApplied)
                    throw new ConflictException("Giá trị gói cũ đã thay đổi theo ngày; hãy tạo lại yêu cầu nâng cấp để tính lại số tiền.");
            }

            if (!string.IsNullOrWhiteSpace(gatewayReference)
                && await db.Invoices.AnyAsync(x => x.GatewayTransactionReference == gatewayReference && x.Id != invoiceId, ct))
            {
                throw new ConflictException("Mã giao dịch cổng thanh toán này đã được sử dụng cho hóa đơn khác.");
            }

            var oldSnapshot = new
            {
                invoiceStatus = invoice.Status,
                subscriptionStatus = subscription.PaymentStatus,
                subscriptionStartDate = subscription.StartDate,
                subscriptionEndDate = subscription.EndDate
            };

            var normalizedUtcNow = DateTime.SpecifyKind(utcNow, DateTimeKind.Utc);
            invoice.MarkCompleted(method, collectorId, normalizedUtcNow, note, gatewayReference);

            // Shift start/end dates to Vietnam payment date if member paid after the pending creation date
            // (preserves future start dates for renewals starting after a current active subscription).
            var todayVn = CenterTime.ToLocal(normalizedUtcNow).Date;
            if (subscription.StartDate.Date < todayVn)
            {
                var months = subscription.DurationMonths is > 0
                    ? subscription.DurationMonths.Value
                    : string.Equals(subscription.BillingPeriod, "yearly", StringComparison.OrdinalIgnoreCase) ? 12 : 1;
                subscription.StartDate = todayVn;
                subscription.EndDate = todayVn.AddMonths(months);
            }

            subscription.PaymentMethod = method;
            subscription.PaymentStatus = SubscriptionPaymentStatuses.Completed;
            subscription.PaidAt = normalizedUtcNow;

            if (previousSubscription is not null)
            {
                var previousState = new
                {
                    paymentStatus = previousSubscription.PaymentStatus,
                    endDate = previousSubscription.EndDate,
                    autoRenew = previousSubscription.AutoRenew
                };
                previousSubscription.PaymentStatus = SubscriptionPaymentStatuses.Upgraded;
                var dayBeforeUpgrade = todayVn.AddDays(-1);
                previousSubscription.EndDate = previousSubscription.StartDate.Date > dayBeforeUpgrade
                    ? previousSubscription.StartDate.Date
                    : dayBeforeUpgrade;
                previousSubscription.AutoRenew = false;

                db.AuditLogs.Add(new AuditLog
                {
                    ActorId = collectorId ?? invoice.UserId
                        ?? throw new ConflictException("Không xác định được hội viên hoặc nhân viên thực hiện thanh toán."),
                    Action = "subscription.upgraded",
                    EntityType = "subscription",
                    EntityId = previousSubscription.Id,
                    OldValue = JsonSerializer.Serialize(previousState),
                    NewValue = JsonSerializer.Serialize(new
                    {
                        paymentStatus = previousSubscription.PaymentStatus,
                        endDate = previousSubscription.EndDate,
                        autoRenew = previousSubscription.AutoRenew,
                        replacedBySubscriptionId = subscription.Id,
                        invoiceId = invoice.Id
                    })
                });
            }

            db.AuditLogs.Add(new AuditLog
            {
                ActorId = collectorId ?? invoice.UserId
                    ?? throw new ConflictException("Không xác định được hội viên hoặc nhân viên thực hiện thanh toán."),
                Action = string.IsNullOrWhiteSpace(gatewayReference) ? "invoice.collected" : "invoice.online_confirmed",
                EntityType = "invoice",
                EntityId = invoice.Id,
                OldValue = JsonSerializer.Serialize(oldSnapshot),
                NewValue = JsonSerializer.Serialize(new
                {
                    invoice.InvoiceNumber,
                    invoiceStatus = invoice.Status,
                    invoice.PaymentMethod,
                    invoice.TotalAmount,
                    invoice.GatewayTransactionReference,
                    subscriptionId = subscription.Id,
                    subscriptionStatus = subscription.PaymentStatus,
                    subscriptionStartDate = subscription.StartDate,
                    subscriptionEndDate = subscription.EndDate
                })
            });

            await db.SaveChangesAsync(ct);

            if (transaction is not null)
                await transaction.CommitAsync(ct);

            return invoice;
        }
        finally
        {
            if (transaction is not null)
                await transaction.DisposeAsync();
        }
    }

    public async Task<Invoice> CancelAsync(Guid invoiceId, Guid actorId, string? reason, CancellationToken ct)
    {
        var isRelational = db.Database.IsRelational();
        IDbContextTransaction? transaction = null;

        try
        {
            if (isRelational)
                transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            var invoice = isRelational
                ? await db.Invoices.FromSqlInterpolated($"SELECT * FROM public.invoices WHERE id = {invoiceId} FOR UPDATE")
                    .SingleOrDefaultAsync(ct)
                : await db.Invoices.SingleOrDefaultAsync(x => x.Id == invoiceId, ct);

            if (invoice is null)
                throw new NotFoundException("Không tìm thấy hóa đơn.");

            if (string.Equals(invoice.Status, InvoiceStatuses.Completed, StringComparison.OrdinalIgnoreCase))
                throw new ConflictException("Không thể hủy hóa đơn đã thanh toán hoàn tất.");

            if (string.Equals(invoice.Status, InvoiceStatuses.Cancelled, StringComparison.OrdinalIgnoreCase))
            {
                if (transaction is not null)
                    await transaction.CommitAsync(ct);
                return invoice;
            }

            var oldStatus = invoice.Status;
            invoice.Cancel(reason);

            db.AuditLogs.Add(new AuditLog
            {
                ActorId = actorId,
                Action = "invoice.cancelled",
                EntityType = "invoice",
                EntityId = invoice.Id,
                OldValue = JsonSerializer.Serialize(new { status = oldStatus }),
                NewValue = JsonSerializer.Serialize(new { status = invoice.Status, reason = invoice.Note })
            });

            await db.SaveChangesAsync(ct);
            if (transaction is not null)
                await transaction.CommitAsync(ct);
            return invoice;
        }
        finally
        {
            if (transaction is not null)
                await transaction.DisposeAsync();
        }
    }

    private async Task<IReadOnlyList<InvoiceItem>> EnrichAsync(IReadOnlyList<Invoice> invoices, CancellationToken ct)
    {
        if (invoices.Count == 0)
            return [];

        var userIds = invoices
            .Where(x => x.UserId.HasValue)
            .Select(x => x.UserId!.Value)
            .Distinct()
            .ToList();

        var subIds = invoices
            .Where(x => x.SubscriptionId.HasValue)
            .Select(x => x.SubscriptionId!.Value)
            .Distinct()
            .ToList();

        var usersById = userIds.Count == 0
            ? new Dictionary<Guid, (string FullName, string? MemberCode)>()
            : (await db.Users.AsNoTracking()
                .Where(x => userIds.Contains(x.Id))
                .Select(x => new { x.Id, x.FullName, x.MemberCode })
                .ToListAsync(ct))
                .ToDictionary(x => x.Id, x => (x.FullName, x.MemberCode));

        var packageNamesBySubId = subIds.Count == 0
            ? new Dictionary<Guid, string?>()
            : (await db.Subscriptions.AsNoTracking()
                .Include(x => x.Package)
                .Where(x => subIds.Contains(x.Id))
                .Select(x => new { x.Id, PackageName = x.Package != null ? x.Package.Name : null })
                .ToListAsync(ct))
                .ToDictionary(x => x.Id, x => x.PackageName);

        return invoices.Select(inv =>
        {
            string? memberName = null;
            string? memberCode = null;
            if (inv.UserId is { } uid && usersById.TryGetValue(uid, out var userInfo))
            {
                memberName = userInfo.FullName;
                memberCode = userInfo.MemberCode;
            }

            string? packageName = null;
            if (inv.SubscriptionId is { } sid)
                packageNamesBySubId.TryGetValue(sid, out packageName);

            return new InvoiceItem(
                inv.Id,
                inv.InvoiceNumber,
                inv.UserId,
                inv.SubscriptionId,
                inv.TotalAmount,
                inv.Status,
                inv.PaymentMethod,
                inv.CreatedAt,
                inv.PaidAt,
                inv.CollectedByUserId,
                inv.GatewayTransactionReference,
                inv.Note,
                memberName,
                memberCode,
                packageName,
                inv.InvoiceType);
        }).ToArray();
    }
}
