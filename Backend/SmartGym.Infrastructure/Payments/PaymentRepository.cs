using System.Data;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using SmartGym.Application.Common;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Common.Models;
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
            .Where(invoice => invoice.UserId == userId)
            .OrderByDescending(invoice => invoice.CreatedAt)
            .ToListAsync(ct);

        var rows = await EnrichInvoicesAsync(invoices.Select(invoice => invoice.Id).ToArray(), ct);
        var rowsById = rows.ToDictionary(row => row.Invoice.Id);
        return invoices.Select(invoice => rowsById[invoice.Id]).Select(MapRow).ToArray();
    }

    public async Task<PagedResult<InvoiceItem>> ListAsync(
        InvoiceListQuery query,
        DateTime? fromUtc,
        DateTime? toUtc,
        CancellationToken ct)
    {
        var baseQuery = db.Invoices.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Status))
            baseQuery = baseQuery.Where(invoice => invoice.Status == query.Status);

        if (query.UserId is { } userId)
            baseQuery = baseQuery.Where(invoice => invoice.UserId == userId);

        if (fromUtc is { } from)
            baseQuery = baseQuery.Where(invoice => invoice.CreatedAt >= from);

        if (toUtc is { } to)
            baseQuery = baseQuery.Where(invoice => invoice.CreatedAt < to);

        var totalCount = await baseQuery.CountAsync(ct);
        var invoices = await baseQuery
            .OrderByDescending(invoice => invoice.CreatedAt)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync(ct);

        var rows = await EnrichInvoicesAsync(invoices.Select(invoice => invoice.Id).ToArray(), ct);
        var rowsById = rows.ToDictionary(row => row.Invoice.Id);
        var items = invoices.Select(invoice => rowsById[invoice.Id]).Select(MapRow).ToArray();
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
            invoice.Note);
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
                transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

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
                transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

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

    private async Task<IReadOnlyList<EnrichedInvoiceRow>> EnrichInvoicesAsync(
        IReadOnlyCollection<Guid> invoiceIds,
        CancellationToken ct)
    {
        if (invoiceIds.Count == 0)
            return [];

        return await (
        from inv in db.Invoices.AsNoTracking().Where(invoice => invoiceIds.Contains(invoice.Id))
        join member in db.Users.AsNoTracking() on inv.UserId equals member.Id into memberGroup
        from member in memberGroup.DefaultIfEmpty()
        join sub in db.Subscriptions.AsNoTracking() on inv.SubscriptionId equals sub.Id into subGroup
        from sub in subGroup.DefaultIfEmpty()
        join pkg in db.Packages.AsNoTracking() on sub.PackageId equals pkg.Id into pkgGroup
        from pkg in pkgGroup.DefaultIfEmpty()
        select new EnrichedInvoiceRow(
            inv,
            member != null ? member.FullName : null,
            member != null ? member.MemberCode : null,
            pkg != null ? pkg.Name : null))
            .ToListAsync(ct);
    }

    private static InvoiceItem MapRow(EnrichedInvoiceRow row) => new(
        row.Invoice.Id,
        row.Invoice.InvoiceNumber,
        row.Invoice.UserId,
        row.Invoice.SubscriptionId,
        row.Invoice.TotalAmount,
        row.Invoice.Status,
        row.Invoice.PaymentMethod,
        row.Invoice.CreatedAt,
        row.Invoice.PaidAt,
        row.Invoice.CollectedByUserId,
        row.Invoice.GatewayTransactionReference,
        row.Invoice.Note,
        row.MemberName,
        row.MemberCode,
        row.PackageName);

    private sealed record EnrichedInvoiceRow(
        Invoice Invoice,
        string? MemberName,
        string? MemberCode,
        string? PackageName);
}
