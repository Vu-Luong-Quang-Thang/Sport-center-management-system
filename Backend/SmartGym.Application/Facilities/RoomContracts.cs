using SmartGym.Domain.Constants;

namespace SmartGym.Application.Facilities;

public sealed record CatalogOptionsResponse(
    IReadOnlyList<OptionDefinition> TrainingGoals,
    IReadOnlyList<OptionDefinition> TrainingLevels,
    IReadOnlyList<OptionDefinition> ClassTypes,
    IReadOnlyList<OptionDefinition> RoomTypes,
    IReadOnlyList<OptionDefinition> PackageFacilityScopes,
    IReadOnlyList<OptionDefinition> SubscriptionChangeTypes,
    IReadOnlyList<OptionDefinition> InvoiceTypes);

public sealed record RoomSportItemResponse(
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
    bool IsActive,
    IReadOnlyList<RoomSportItemResponse> Sports);

public sealed record RoomWriteRequest
{
    public string Name { get; init; } = string.Empty;
    public int MaxCapacity { get; init; }
    public string? RoomType { get; init; }
    public bool? IsActive { get; init; }
    public IReadOnlyList<Guid>? SportIds { get; init; }
}

public sealed record RoomDeleteResult(Guid Id, bool SoftDisabled);

public sealed record FacilitySportItemResponse(
    Guid SportId,
    string Name,
    string? Description,
    bool SportActive,
    bool SupportsPrivateClass,
    bool RequiresPrivateClass,
    bool IsAssigned);

public sealed record FacilitySportsResponse(
    Guid FacilityId,
    string FacilityName,
    IReadOnlyList<FacilitySportItemResponse> Sports);

public sealed record UpdateFacilitySportsRequest(IReadOnlyList<Guid> SportIds);

public sealed record FacilityCoachSummaryResponse(
    Guid CoachId,
    Guid UserId,
    string FullName,
    string? Email,
    string? Specialty,
    int? ExperienceYears,
    bool IsActive,
    Guid? FacilityId,
    string? FacilityName,
    IReadOnlyList<Guid> SportIds);

public sealed record AssignCoachFacilityRequest(Guid FacilityId);

