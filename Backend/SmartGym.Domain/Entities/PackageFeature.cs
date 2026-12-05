namespace SmartGym.Domain.Entities;

public sealed class PackageFeature
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string PackageId { get; set; } = null!;
    public string FeatureText { get; set; } = null!;
    public bool IsHighlighted { get; set; }
    public Package Package { get; set; } = null!;
}
