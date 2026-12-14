namespace SmartGym.Domain.Entities;

/// <summary>
/// Many-to-many link indicating which sports are offered at a given facility,
/// mapped to <c>public.facility_sports</c>.
/// </summary>
public sealed class FacilitySport
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid FacilityId { get; set; }
    public Guid SportId { get; set; }
    public bool Status { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public Facility Facility { get; set; } = null!;
    public Sport Sport { get; set; } = null!;
}
