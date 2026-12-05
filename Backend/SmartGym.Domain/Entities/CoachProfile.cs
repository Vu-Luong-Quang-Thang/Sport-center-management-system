namespace SmartGym.Domain.Entities;

/// <summary>
/// Extended coach profile mapped to public.coach_profiles.
/// </summary>
public sealed class CoachProfile
{
    public Guid UserId { get; set; }
    public string? Specialties { get; set; }
    public string? Certifications { get; set; }
    public int? ExperienceYears { get; set; }
    public string? Bio { get; set; }

    public User User { get; set; } = null!;
}
