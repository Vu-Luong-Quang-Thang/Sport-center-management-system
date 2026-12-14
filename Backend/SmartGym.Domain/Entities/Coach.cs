namespace SmartGym.Domain.Entities;

/// <summary>
/// Coach record mapped to public.coaches.
/// </summary>
public sealed class Coach
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid? FacilityId { get; set; }
    public string? Specialty { get; set; }
    public string? Bio { get; set; }
    public int? ExperienceYears { get; set; }
    public decimal? Rating { get; set; }
    public bool Status { get; set; } = true;

    public User User { get; set; } = null!;
    public Facility? Facility { get; set; }
}
