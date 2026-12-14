namespace SmartGym.Application.Facilities;

public sealed record RoomSportSummary(
    Guid Id,
    string Name,
    bool IsActive);

public sealed record RoomResponse(
    Guid Id,
    Guid FacilityId,
    string FacilityName,
    string Name,
    int MaxCapacity,
    string RoomType,
    Guid? SportId,
    string? SportName,
    IReadOnlyList<RoomSportSummary> Sports,
    bool IsMultiPurpose,
    bool IsActive,
    DateTimeOffset CreatedAt);

public sealed record RoomWriteRequest
{
    public string Name { get; init; } = string.Empty;
    public int MaxCapacity { get; init; }
    public string? RoomType { get; init; }
    public Guid? SportId { get; init; }
    public IReadOnlyList<Guid>? SportIds { get; init; }
    public bool? IsActive { get; init; }
}

public sealed record RoomDeleteResult(Guid Id, bool SoftDisabled);

public sealed record FacilitySportItemResponse(
    Guid SportId,
    string SportName,
    string? Description,
    string? ImageUrl,
    bool SportIsActive,
    bool SupportsPrivateClass,
    bool RequiresPrivateClass,
    bool IsOfferedAtFacility);

public sealed record FacilitySportsResponse(
    Guid FacilityId,
    string FacilityName,
    IReadOnlyList<FacilitySportItemResponse> Sports);

public sealed record UpdateFacilitySportsRequest(IReadOnlyList<Guid> SportIds);

public sealed record AssignCoachFacilityRequest(Guid FacilityId);

public sealed record CoachFacilityAssignmentResponse(
    Guid CoachId,
    Guid UserId,
    string CoachName,
    Guid? FacilityId,
    string? FacilityName,
    bool CoachActive);
