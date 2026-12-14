namespace SmartGym.Application.Sports;

public sealed record SportResponse(
    Guid Id,
    string Name,
    string? Description,
    string? ImageUrl,
    bool IsActive,
    bool SupportsPrivateClass = false,
    bool RequiresPrivateClass = false);

public sealed record SportWriteRequest
{
    public string Name { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string? ImageUrl { get; init; }
    public bool? IsActive { get; init; }
    public bool? SupportsPrivateClass { get; init; }
    public bool? RequiresPrivateClass { get; init; }
}

public sealed record SportDeleteResult(Guid Id, bool SoftDisabled);

public sealed record SportPricingPackageResponse(
    string PackageId,
    string Name,
    string PackageType,
    string? Tagline,
    decimal? MonthlyPrice,
    decimal? YearlyPrice,
    string? Description);

public sealed record SportPricingResponse(
    Guid SportId,
    string SportName,
    IReadOnlyList<SportPricingPackageResponse> Packages);

public sealed record SportCoachSummaryResponse(
    Guid CoachId,
    Guid UserId,
    string FullName,
    string? Email,
    string? Specialty,
    int? ExperienceYears,
    decimal? Rating,
    bool IsActive,
    Guid? FacilityId = null,
    string? FacilityName = null);

public sealed record CoachSportAssignmentResponse(
    Guid CoachId,
    Guid UserId,
    string CoachName,
    bool CoachActive,
    IReadOnlyList<SportResponse> Sports,
    Guid? FacilityId = null,
    string? FacilityName = null);

public sealed record AssignCoachSportsRequest(IReadOnlyList<Guid> SportIds);

public sealed record CoachQualificationResponse(
    Guid CoachId,
    Guid SportId,
    bool IsQualified);
