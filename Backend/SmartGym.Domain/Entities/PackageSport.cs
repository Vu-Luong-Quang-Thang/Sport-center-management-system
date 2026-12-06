namespace SmartGym.Domain.Entities;

/// <summary>Sport included in a package. SportId references public.sports.</summary>
public sealed class PackageSport
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string PackageId { get; set; } = null!;
    public Guid SportId { get; set; }
    public Package Package { get; set; } = null!;
}
