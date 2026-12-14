namespace SmartGym.Application.Memberships;

public sealed record PackageFeatureInput(string Text, bool IsHighlighted = false);
public sealed record MembershipBenefitInput(string Type, string Description);

public sealed record PackageWriteRequest
{
    public string? Id { get; init; }
    public string? Name { get; init; }
    public string? Tagline { get; init; }
    public string? PackageType { get; init; }
    public decimal? MonthlyPrice { get; init; }
    public decimal? YearlyPrice { get; init; }
    public string? Description { get; init; }
    public string? CatalogJson { get; init; }
    public int? TierRank { get; init; }
    public string? FacilityScope { get; init; }
    public decimal? ClassDiscountPct { get; init; }
    public bool? IsActive { get; init; }
    public List<PackageFeatureInput> Features { get; init; } = [];
    public List<MembershipBenefitInput> Benefits { get; init; } = [];
    public List<Guid> SportIds { get; init; } = [];
}

public sealed record PackageFeatureResponse(Guid Id, string Text, bool IsHighlighted);
public sealed record MembershipBenefitResponse(Guid Id, string Type, string Description);

public sealed record PackageResponse(
    string Id,
    string Name,
    string? Tagline,
    string PackageType,
    decimal? MonthlyPrice,
    decimal? YearlyPrice,
    string? Description,
    bool IsActive,
    string? CatalogJson,
    int TierRank,
    string FacilityScope,
    decimal ClassDiscountPct,
    IReadOnlyList<PackageFeatureResponse> Features,
    IReadOnlyList<MembershipBenefitResponse> Benefits,
    IReadOnlyList<Guid> SportIds);

public sealed record PackageDeleteResult(string Id, bool SoftDisabled);
