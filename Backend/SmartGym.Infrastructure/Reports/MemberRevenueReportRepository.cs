using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Reports;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Enums;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Reports;

public sealed class MemberRevenueReportRepository(SmartGymDbContext db) : IMemberRevenueReportRepository
{
    public async Task<IReadOnlyList<RevenueInvoiceRecord>> GetRevenueInvoicesAsync(
        DateTime previousPeriodStartUtc,
        DateTime periodEndExclusiveUtc,
        CancellationToken cancellationToken = default)
    {
        var invoices = await db.Invoices.AsNoTracking()
            .Where(i =>
                (i.PaidAt != null && i.PaidAt >= previousPeriodStartUtc && i.PaidAt < periodEndExclusiveUtc)
                || (i.CreatedAt >= previousPeriodStartUtc && i.CreatedAt < periodEndExclusiveUtc))
            .Select(i => new
            {
                i.Id,
                i.UserId,
                i.SubscriptionId,
                i.TotalAmount,
                i.InvoiceType,
                i.Status,
                i.PaymentMethod,
                i.GatewayTransactionReference,
                i.CreatedAt,
                i.PaidAt
            })
            .ToListAsync(cancellationToken);

        if (invoices.Count == 0)
        {
            return [];
        }

        var subIds = invoices
            .Where(i => i.SubscriptionId.HasValue)
            .Select(i => i.SubscriptionId!.Value)
            .Distinct()
            .ToList();

        var subscriptionsById = new Dictionary<Guid, SubscriptionLookup>();
        var packageIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var sportIds = new HashSet<Guid>();
        var subSportsBySubId = new Dictionary<Guid, List<Guid>>();

        if (subIds.Count > 0)
        {
            var subs = await db.Subscriptions.AsNoTracking()
                .Where(s => subIds.Contains(s.Id))
                .Select(s => new SubscriptionLookup(
                    s.Id,
                    s.PackageId,
                    s.SportId,
                    s.DiscountAmount,
                    s.BillingPeriod,
                    s.Quantity,
                    s.DurationMonths,
                    s.ChangeType,
                    s.CreditApplied))
                .ToListAsync(cancellationToken);

            foreach (var s in subs)
            {
                subscriptionsById[s.Id] = s;
                if (!string.IsNullOrWhiteSpace(s.PackageId))
                    packageIds.Add(s.PackageId);
                if (s.SportId.HasValue)
                    sportIds.Add(s.SportId.Value);
            }

            var subSports = await db.SubscriptionSports.AsNoTracking()
                .Where(ss => subIds.Contains(ss.SubscriptionId))
                .Select(ss => new { ss.SubscriptionId, ss.SportId })
                .ToListAsync(cancellationToken);

            foreach (var ss in subSports)
            {
                if (!subSportsBySubId.TryGetValue(ss.SubscriptionId, out var list))
                {
                    list = [];
                    subSportsBySubId[ss.SubscriptionId] = list;
                }
                list.Add(ss.SportId);
                sportIds.Add(ss.SportId);
            }
        }

        var packagesById = new Dictionary<string, PackageLookup>(StringComparer.OrdinalIgnoreCase);
        var pkgSportsByPkgId = new Dictionary<string, List<Guid>>(StringComparer.OrdinalIgnoreCase);

        if (packageIds.Count > 0)
        {
            var pkgIdList = packageIds.ToList();
            var pkgs = await db.Packages.AsNoTracking()
                .Where(p => pkgIdList.Contains(p.Id))
                .Select(p => new PackageLookup(p.Id, p.Name, p.PackageType))
                .ToListAsync(cancellationToken);

            foreach (var p in pkgs)
            {
                packagesById[p.Id] = p;
            }

            var pkgSports = await db.PackageSports.AsNoTracking()
                .Where(ps => pkgIdList.Contains(ps.PackageId))
                .Select(ps => new { ps.PackageId, ps.SportId })
                .ToListAsync(cancellationToken);

            foreach (var ps in pkgSports)
            {
                if (!pkgSportsByPkgId.TryGetValue(ps.PackageId, out var list))
                {
                    list = [];
                    pkgSportsByPkgId[ps.PackageId] = list;
                }
                list.Add(ps.SportId);
                sportIds.Add(ps.SportId);
            }
        }

        var sportNamesById = await LoadSportNamesAsync(sportIds, cancellationToken);

        var result = new List<RevenueInvoiceRecord>(invoices.Count);
        foreach (var inv in invoices)
        {
            SubscriptionLookup? sub = null;
            if (inv.SubscriptionId.HasValue)
            {
                subscriptionsById.TryGetValue(inv.SubscriptionId.Value, out sub);
            }

            PackageLookup? pkg = null;
            if (sub is not null && !string.IsNullOrWhiteSpace(sub.PackageId))
            {
                packagesById.TryGetValue(sub.PackageId, out pkg);
            }

            var resolvedSports = ResolveSportsForSubscription(
                sub?.Id,
                sub?.SportId,
                sub?.PackageId,
                subSportsBySubId,
                pkgSportsByPkgId,
                sportNamesById);

            result.Add(new RevenueInvoiceRecord(
                InvoiceId: inv.Id,
                UserId: inv.UserId,
                SubscriptionId: inv.SubscriptionId,
                TotalAmount: inv.TotalAmount,
                DiscountAmount: sub?.DiscountAmount ?? 0m,
                Status: inv.Status,
                PaymentMethod: inv.PaymentMethod,
                CreatedAtUtc: inv.CreatedAt,
                PaidAtUtc: inv.PaidAt,
                PackageId: sub?.PackageId,
                PackageName: pkg?.Name,
                PackageType: pkg?.PackageType,
                Sports: resolvedSports,
                GatewayTransactionReference: inv.GatewayTransactionReference,
                BillingPeriod: sub?.BillingPeriod,
                Quantity: sub is { Quantity: > 0 } ? sub.Quantity : 1,
                DurationMonths: sub?.DurationMonths,
                ChangeType: sub?.ChangeType,
                CreditApplied: sub?.CreditApplied ?? 0m,
                InvoiceType: string.IsNullOrWhiteSpace(inv.InvoiceType) ? InvoiceTypes.Membership : inv.InvoiceType));
        }

        return result;
    }

    public async Task<IReadOnlyList<MemberAccountRecord>> GetMemberAccountsAsync(
        CancellationToken cancellationToken = default)
    {
        var users = await db.Users.AsNoTracking()
            .Select(u => new
            {
                u.Id,
                u.FullName,
                u.MemberCode,
                u.Email,
                u.PhoneNumber,
                u.Status,
                u.CreatedAt,
                RoleName = u.Role != null ? u.Role.Name : null
            })
            .ToListAsync(cancellationToken);

        return users
            .Where(u => RoleNames.TryParseUserRole(u.RoleName, out var role) && role == UserRole.Member)
            .Select(u => new MemberAccountRecord(
                u.Id,
                u.FullName,
                u.MemberCode,
                u.Email,
                u.PhoneNumber,
                u.Status,
                u.CreatedAt))
            .ToArray();
    }

    public async Task<IReadOnlyList<MemberSubscriptionRecord>> GetMemberSubscriptionsAsync(
        CancellationToken cancellationToken = default)
    {
        var subscriptions = await db.Subscriptions.AsNoTracking()
            .Select(s => new
            {
                s.Id,
                s.UserId,
                MemberName = s.User != null ? s.User.FullName : "Hội viên",
                MemberCode = s.User != null ? s.User.MemberCode : null,
                Email = s.User != null ? s.User.Email : null,
                PhoneNumber = s.User != null ? s.User.PhoneNumber : null,
                s.PackageId,
                PackageName = s.Package != null ? s.Package.Name : null,
                PackageType = s.Package != null ? s.Package.PackageType : null,
                s.SportId,
                s.PaymentStatus,
                s.StartDate,
                s.EndDate,
                s.AutoRenew,
                s.CreatedAt,
                s.PaidAt,
                s.BillingPeriod,
                s.Quantity,
                s.DurationMonths,
                s.ChangeType,
                s.TotalAmount,
                s.CreditApplied
            })
            .ToListAsync(cancellationToken);

        if (subscriptions.Count == 0)
        {
            return [];
        }

        var subIds = subscriptions.Select(s => s.Id).ToList();
        var packageIds = subscriptions
            .Where(s => !string.IsNullOrWhiteSpace(s.PackageId))
            .Select(s => s.PackageId!)
            .Distinct()
            .ToList();

        var sportIds = new HashSet<Guid>();
        foreach (var s in subscriptions)
        {
            if (s.SportId.HasValue)
                sportIds.Add(s.SportId.Value);
        }

        var subSportsBySubId = new Dictionary<Guid, List<Guid>>();
        var subSports = await db.SubscriptionSports.AsNoTracking()
            .Where(ss => subIds.Contains(ss.SubscriptionId))
            .Select(ss => new { ss.SubscriptionId, ss.SportId })
            .ToListAsync(cancellationToken);

        foreach (var ss in subSports)
        {
            if (!subSportsBySubId.TryGetValue(ss.SubscriptionId, out var list))
            {
                list = [];
                subSportsBySubId[ss.SubscriptionId] = list;
            }
            list.Add(ss.SportId);
            sportIds.Add(ss.SportId);
        }

        var pkgSportsByPkgId = new Dictionary<string, List<Guid>>(StringComparer.OrdinalIgnoreCase);
        if (packageIds.Count > 0)
        {
            var pkgSports = await db.PackageSports.AsNoTracking()
                .Where(ps => packageIds.Contains(ps.PackageId))
                .Select(ps => new { ps.PackageId, ps.SportId })
                .ToListAsync(cancellationToken);

            foreach (var ps in pkgSports)
            {
                if (!pkgSportsByPkgId.TryGetValue(ps.PackageId, out var list))
                {
                    list = [];
                    pkgSportsByPkgId[ps.PackageId] = list;
                }
                list.Add(ps.SportId);
                sportIds.Add(ps.SportId);
            }
        }

        var sportNamesById = await LoadSportNamesAsync(sportIds, cancellationToken);

        return subscriptions
            .Select(s => new MemberSubscriptionRecord(
                SubscriptionId: s.Id,
                UserId: s.UserId,
                MemberName: s.MemberName,
                MemberCode: s.MemberCode,
                Email: s.Email,
                PhoneNumber: s.PhoneNumber,
                PackageId: s.PackageId,
                PackageName: s.PackageName,
                PackageType: s.PackageType,
                PaymentStatus: s.PaymentStatus,
                StartDate: s.StartDate,
                EndDate: s.EndDate,
                AutoRenew: s.AutoRenew,
                CreatedAtUtc: s.CreatedAt,
                PaidAtUtc: s.PaidAt,
                Sports: ResolveSportsForSubscription(
                    s.Id,
                    s.SportId,
                    s.PackageId,
                    subSportsBySubId,
                    pkgSportsByPkgId,
                    sportNamesById),
                BillingPeriod: s.BillingPeriod,
                Quantity: s.Quantity > 0 ? s.Quantity : 1,
                DurationMonths: s.DurationMonths,
                ChangeType: s.ChangeType,
                TotalAmount: s.TotalAmount,
                CreditApplied: s.CreditApplied))
            .ToArray();
    }

    private async Task<Dictionary<Guid, string>> LoadSportNamesAsync(
        HashSet<Guid> sportIds,
        CancellationToken cancellationToken)
    {
        if (sportIds.Count == 0)
        {
            return [];
        }

        var idList = sportIds.ToList();
        return await db.Sports.AsNoTracking()
            .Where(s => idList.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, s => s.Name, cancellationToken);
    }

    private static IReadOnlyList<ReportSportRef> ResolveSportsForSubscription(
        Guid? subscriptionId,
        Guid? directSportId,
        string? packageId,
        Dictionary<Guid, List<Guid>> subSportsBySubId,
        Dictionary<string, List<Guid>> pkgSportsByPkgId,
        Dictionary<Guid, string> sportNamesById)
    {
        IEnumerable<Guid> chosenIds;
        if (subscriptionId.HasValue
            && subSportsBySubId.TryGetValue(subscriptionId.Value, out var explicitSports)
            && explicitSports.Count > 0)
        {
            chosenIds = explicitSports;
        }
        else if (directSportId.HasValue && directSportId.Value != Guid.Empty)
        {
            chosenIds = [directSportId.Value];
        }
        else if (!string.IsNullOrWhiteSpace(packageId)
            && pkgSportsByPkgId.TryGetValue(packageId, out var packageSports)
            && packageSports.Count > 0)
        {
            chosenIds = packageSports;
        }
        else
        {
            return [];
        }

        return chosenIds
            .Distinct()
            .Select(id => new ReportSportRef(id, sportNamesById.TryGetValue(id, out var name) ? name : "Bộ môn khác"))
            .ToArray();
    }

    private sealed record SubscriptionLookup(
        Guid Id,
        string? PackageId,
        Guid? SportId,
        decimal DiscountAmount,
        string? BillingPeriod,
        int Quantity,
        int? DurationMonths,
        string? ChangeType,
        decimal CreditApplied);
    private sealed record PackageLookup(string Id, string Name, string PackageType);
}
