namespace SmartGym.Domain.Entities;

public sealed class MembershipBenefit
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string PackageId { get; set; } = null!;
    public string BenefitType { get; set; } = null!;
    public string Description { get; set; } = null!;
    public Package Package { get; set; } = null!;
}
