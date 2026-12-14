using SmartGym.Domain.Constants;

namespace SmartGym.Domain.Entities;

/// <summary>Membership or sport package listed in the public package catalog.</summary>
public sealed class Package
{
    public string Id { get; set; } = null!;
    public string Name { get; set; } = null!;
    public string? Tagline { get; set; }
    public string PackageType { get; set; } = "sport";
    public decimal? MonthlyPrice { get; set; }
    public decimal? YearlyPrice { get; set; }
    public string? Description { get; set; }
    public bool Status { get; set; } = true;
    public string? CatalogJson { get; set; }
    public int TierRank { get; set; } = 1;
    public string FacilityScope { get; set; } = PackageFacilityScopes.AllFacilities;
    public decimal ClassDiscountPct { get; set; }

    public ICollection<PackageFeature> Features { get; set; } = new List<PackageFeature>();
    public ICollection<MembershipBenefit> Benefits { get; set; } = new List<MembershipBenefit>();
    public ICollection<PackageSport> Sports { get; set; } = new List<PackageSport>();
    public ICollection<Subscription> Subscriptions { get; set; } = new List<Subscription>();
}
