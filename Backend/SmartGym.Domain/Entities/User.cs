namespace SmartGym.Domain.Entities;

/// <summary>
/// Core user account entity mapped to <c>public.users</c> (29-table Supabase schema).
/// Declared <c>partial</c> so feature modules (e.g., CoachProfile, Subscriptions) can add navigation properties cleanly without merge conflicts.
/// </summary>
public partial class User
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid? RoleId { get; set; }
    public string FullName { get; set; } = null!;
    public string? PhoneNumber { get; set; }
    public string? Email { get; set; }
    public string? PasswordHash { get; set; }
    public string? AvatarUrl { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public string? Gender { get; set; }
    public string? EmergencyContact { get; set; }
    public bool Status { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public string? MemberCode { get; set; }
    public string? TrainingGoal { get; set; }
    public string? TrainingLevel { get; set; }
    public string? Address { get; set; }

    public Role? Role { get; set; }
}
