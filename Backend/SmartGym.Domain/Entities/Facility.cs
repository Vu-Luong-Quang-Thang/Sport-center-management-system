using SmartGym.Domain.Common;

namespace SmartGym.Domain.Entities;

/// <summary>
/// Sports center branch or facility record mapped to <c>public.facilities</c>.
/// </summary>
public sealed class Facility : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string? Address { get; set; }
    public string? Hotline { get; set; }
    public string? ImageUrl { get; set; }
    public bool Status { get; set; } = true;

    public ICollection<Room> Rooms { get; set; } = new List<Room>();
    public ICollection<FacilitySport> FacilitySports { get; set; } = new List<FacilitySport>();
    public ICollection<Coach> Coaches { get; set; } = new List<Coach>();
}
