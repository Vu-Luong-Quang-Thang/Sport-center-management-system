namespace SmartGym.Domain.Entities;

/// <summary>
/// Many-to-many specialization link between <c>public.coaches</c> and <c>public.sports</c>,
/// mapped to <c>public.coach_sports</c>.
/// </summary>
public sealed class CoachSport
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CoachId { get; set; }
    public Guid SportId { get; set; }

    public Coach Coach { get; set; } = null!;
    public Sport Sport { get; set; } = null!;
}
