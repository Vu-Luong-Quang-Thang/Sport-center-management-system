namespace SmartGym.Domain.Entities;

/// <summary>
/// Many-to-many suitability link between <c>public.rooms</c> and <c>public.sports</c>,
/// mapped to <c>public.room_sports</c>.
/// </summary>
public sealed class RoomSport
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid RoomId { get; set; }
    public Guid SportId { get; set; }

    public Room Room { get; set; } = null!;
    public Sport Sport { get; set; } = null!;
}
