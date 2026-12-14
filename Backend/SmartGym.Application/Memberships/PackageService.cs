using System.Text.Json;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Memberships;

public sealed class PackageService(IPackageRepository packages) : IPackageService
{
    private static readonly HashSet<string> PackageTypes =
        ["single_sport", "multi_sport", "all_access", "membership", "sport"];

    public async Task<IReadOnlyList<PackageResponse>> GetPackagesAsync(CancellationToken cancellationToken = default)
    {
        var items = await packages.GetActiveAsync(cancellationToken);
        return items.Select(Map).ToArray();
    }

    public async Task<IReadOnlyList<PackageResponse>> GetAllPackagesForManagementAsync(CancellationToken cancellationToken = default)
    {
        var items = await packages.GetAllAsync(cancellationToken);
        return items.Select(Map).ToArray();
    }

    public async Task<PackageResponse> GetPackageAsync(string id, CancellationToken cancellationToken = default)
    {
        var normalizedId = NormalizeId(id);
        var package = await packages.GetByIdAsync(normalizedId, cancellationToken: cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói tập đang mở bán.");
        return Map(package);
    }

    public async Task<PackageResponse> CreatePackageAsync(PackageWriteRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var id = NormalizeId(request.Id);
        if (await packages.GetByIdAsync(id, includeInactive: true, cancellationToken) is not null)
            throw new ConflictException("Mã gói tập đã tồn tại.");

        var package = BuildPackage(id, request, isActive: true);
        await packages.AddAsync(package, cancellationToken);
        return Map(package);
    }

    public async Task<PackageResponse> UpdatePackageAsync(string id, PackageWriteRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var normalizedId = NormalizeId(id);
        var package = await packages.GetByIdAsync(normalizedId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói tập.");

        var replacement = BuildPackage(normalizedId, request with
        {
            TierRank = request.TierRank ?? package.TierRank,
            FacilityScope = request.FacilityScope ?? package.FacilityScope,
            ClassDiscountPct = request.ClassDiscountPct ?? package.ClassDiscountPct
        }, request.IsActive ?? package.Status);
        package.Name = replacement.Name;
        package.Tagline = replacement.Tagline;
        package.PackageType = replacement.PackageType;
        package.MonthlyPrice = replacement.MonthlyPrice;
        package.YearlyPrice = replacement.YearlyPrice;
        package.Description = replacement.Description;
        package.CatalogJson = replacement.CatalogJson;
        package.TierRank = replacement.TierRank;
        package.FacilityScope = replacement.FacilityScope;
        package.ClassDiscountPct = replacement.ClassDiscountPct;
        package.Status = replacement.Status;
        package.Features = replacement.Features;
        package.Benefits = replacement.Benefits;
        package.Sports = replacement.Sports;

        await packages.SaveChangesAsync(cancellationToken);
        return Map(package);
    }

    public Task<PackageResponse> SuspendPackageAsync(string id, CancellationToken cancellationToken = default) =>
        SetPackageStatusAsync(id, isActive: false, cancellationToken);

    public Task<PackageResponse> ReactivatePackageAsync(string id, CancellationToken cancellationToken = default) =>
        SetPackageStatusAsync(id, isActive: true, cancellationToken);

    private async Task<PackageResponse> SetPackageStatusAsync(
        string id,
        bool isActive,
        CancellationToken cancellationToken)
    {
        var normalizedId = NormalizeId(id);
        var package = await packages.GetByIdAsync(normalizedId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói tập.");

        if (package.Status != isActive)
        {
            package.Status = isActive;
            await packages.SaveChangesAsync(cancellationToken);
        }

        return Map(package);
    }

    public async Task<PackageDeleteResult> DeletePackageAsync(string id, CancellationToken cancellationToken = default)
    {
        var normalizedId = NormalizeId(id);
        var package = await packages.GetByIdAsync(normalizedId, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói tập.");

        if (await packages.HasSubscriptionsAsync(normalizedId, cancellationToken))
        {
            package.Status = false;
            await packages.SaveChangesAsync(cancellationToken);
            return new PackageDeleteResult(package.Id, SoftDisabled: true);
        }

        await packages.DeleteAsync(package, cancellationToken);
        return new PackageDeleteResult(package.Id, SoftDisabled: false);
    }

    private static Package BuildPackage(string id, PackageWriteRequest request, bool isActive)
    {
        var name = request.Name?.Trim();
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Tên gói không được để trống.");

        var packageType = request.PackageType?.Trim().ToLowerInvariant();
        if (packageType is null || !PackageTypes.Contains(packageType))
            throw new ArgumentException("Loại gói không hợp lệ. Các loại được hỗ trợ: single_sport, multi_sport, all_access, membership, sport.");
        if (request.MonthlyPrice < 0 || request.YearlyPrice < 0)
            throw new ArgumentException("Giá gói không thể âm.");
        if (request.MonthlyPrice is null && request.YearlyPrice is null)
            throw new ArgumentException("Gói cần có giá tháng hoặc giá năm.");
        var tierRank = request.TierRank ?? 1;
        if (tierRank < 1)
            throw new ArgumentException("TierRank phải lớn hơn hoặc bằng 1.");
        var facilityScope = PackageFacilityScopes.Normalize(request.FacilityScope) ?? PackageFacilityScopes.AllFacilities;
        if (!PackageFacilityScopes.IsSupported(facilityScope))
            throw new ArgumentException("FacilityScope không hợp lệ.");
        var classDiscountPct = request.ClassDiscountPct ?? 0m;
        if (classDiscountPct is < 0 or > 100)
            throw new ArgumentException("ClassDiscountPct phải từ 0 đến 100.");

        var tagline = NormalizeOptional(request.Tagline);
        var description = NormalizeOptional(request.Description);
        var catalogJson = NormalizeOptional(request.CatalogJson);
        if (catalogJson is not null)
        {
            try { using var _ = JsonDocument.Parse(catalogJson); }
            catch (JsonException) { throw new ArgumentException("CatalogJson phải là JSON hợp lệ."); }
        }

        var features = request.Features ?? [];
        var benefits = request.Benefits ?? [];
        var sportIds = request.SportIds ?? [];
        if (features.Any(x => string.IsNullOrWhiteSpace(x.Text)))
            throw new ArgumentException("Nội dung feature không được để trống.");
        if (benefits.Any(x => string.IsNullOrWhiteSpace(x.Type) || string.IsNullOrWhiteSpace(x.Description)))
            throw new ArgumentException("Benefit cần có loại và mô tả.");
        if (sportIds.Any(x => x == Guid.Empty))
            throw new ArgumentException("SportId không hợp lệ.");

        return new Package
        {
            Id = id,
            Name = name,
            Tagline = tagline,
            PackageType = packageType,
            MonthlyPrice = request.MonthlyPrice ?? 0m,
            YearlyPrice = request.YearlyPrice ?? 0m,
            Description = description,
            CatalogJson = catalogJson,
            TierRank = tierRank,
            FacilityScope = facilityScope,
            ClassDiscountPct = classDiscountPct,
            Status = isActive,
            Features = features.Select(x => new PackageFeature
            {
                PackageId = id,
                FeatureText = x.Text.Trim(),
                IsHighlighted = x.IsHighlighted
            }).ToList(),
            Benefits = benefits.Select(x => new MembershipBenefit
            {
                PackageId = id,
                BenefitType = x.Type.Trim(),
                Description = x.Description.Trim()
            }).ToList(),
            Sports = sportIds.Distinct().Select(sportId => new PackageSport
            {
                PackageId = id,
                SportId = sportId
            }).ToList()
        };
    }

    private static string NormalizeId(string? id)
    {
        var normalized = id?.Trim();
        if (string.IsNullOrWhiteSpace(normalized)) throw new ArgumentException("Mã gói không được để trống.");
        if (normalized.Length > 100) throw new ArgumentException("Mã gói không được vượt quá 100 ký tự.");
        return normalized;
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static PackageResponse Map(Package package) => new(
        package.Id,
        package.Name,
        package.Tagline,
        package.PackageType,
        package.MonthlyPrice,
        package.YearlyPrice,
        package.Description,
        package.Status,
        package.CatalogJson,
        package.TierRank,
        package.FacilityScope,
        package.ClassDiscountPct,
        package.Features.Select(x => new PackageFeatureResponse(x.Id, x.FeatureText, x.IsHighlighted)).ToArray(),
        package.Benefits.Select(x => new MembershipBenefitResponse(x.Id, x.BenefitType, x.Description)).ToArray(),
        package.Sports.Select(x => x.SportId).ToArray());
}
