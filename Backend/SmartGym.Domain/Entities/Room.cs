using SmartGym.Domain.Common;
using SmartGym.Domain.Constants;

namespace SmartGym.Domain.Entities;

/// <summary>
/// Physical training room belonging to a <see cref="Facility"/>, mapped to <c>public.rooms</c>.
/// </summary>
public sealed class Room : BaseEntity
{
    public Guid FacilityId { get; set; }
    public Guid? SportId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int MaxCapacity { get; set; }
    public string RoomType { get; set; } = RoomTypes.General;
    public bool Status { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public Facility Facility { get; set; } = null!;
    public Sport? Sport { get; set; }
    public ICollection<RoomSport> RoomSports { get; set; } = new List<RoomSport>();
}
