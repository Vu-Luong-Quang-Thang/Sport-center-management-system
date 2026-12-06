namespace SmartGym.Application.Facilities;

public sealed record FacilityResponse(
    Guid Id,
    string Name,
    string Address,
    string? Hotline,
    string? ImageUrl,
    bool IsActive);

public sealed record FacilityWriteRequest
{
    public string Name { get; init; } = string.Empty;
    public string? Address { get; init; }
    public string? Hotline { get; init; }
    public string? ImageUrl { get; init; }
    public bool? IsActive { get; init; }
}

public sealed record FacilityDeleteResult(Guid Id, bool SoftDisabled);
