using SmartGym.Domain.Common;

namespace SmartGym.Domain.Entities;

/// <summary>
/// Sport category record mapped to <c>public.sports</c>.
/// </summary>
public sealed class Sport : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? ImageUrl { get; set; }
    public bool Status { get; set; } = true;

    public ICollection<CoachSport> CoachSports { get; set; } = new List<CoachSport>();
}
