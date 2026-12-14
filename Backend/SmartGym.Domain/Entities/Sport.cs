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
    public bool SupportsPrivateClass { get; set; }
    public bool RequiresPrivateClass { get; set; }

    public ICollection<CoachSport> CoachSports { get; set; } = new List<CoachSport>();
    public ICollection<FacilitySport> FacilitySports { get; set; } = new List<FacilitySport>();
    public ICollection<RoomSport> RoomSports { get; set; } = new List<RoomSport>();
}
