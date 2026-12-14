namespace SmartGym.Application.Classes;

public sealed record SchedulePreviewRequest
{
    public string ScheduleType { get; init; } = "ONE_TIME";
    public DateOnly StartDate { get; init; }
    public TimeOnly StartTime { get; init; }
    public int DurationMinutes { get; init; }
    public IReadOnlyCollection<DayOfWeek>? DaysOfWeek { get; init; }
    public string? EndMode { get; init; }
    public int? Weeks { get; init; }
}

public sealed record ScheduledSessionPreview(
    int SessionNumber,
    DateTimeOffset StartAt,
    DateTimeOffset EndAt);

public sealed record SchedulePreviewResult(
    bool IsValid,
    IReadOnlyList<string> Errors,
    IReadOnlyList<ScheduledSessionPreview> Sessions,
    DateOnly? CalculatedEndDate,
    int TotalSessions);

public sealed record CreateClassRequest
{
    public Guid SportId { get; init; }
    public Guid FacilityId { get; init; }
    public Guid? CoachId { get; init; }
    public string ClassName { get; init; } = string.Empty;
    public string? ScheduleType { get; init; }
    public DateOnly? StartDate { get; init; }
    public TimeOnly? StartTime { get; init; }
    public DateTimeOffset? ScheduleTime { get; init; }
    public int DurationMinutes { get; init; }
    public int Capacity { get; init; }
    public string? Level { get; init; }
    public string? Room { get; init; }
    public IReadOnlyCollection<DayOfWeek>? DaysOfWeek { get; init; }
    public string? EndMode { get; init; }
    public int? Weeks { get; init; }
}

public sealed record CreateClassProposalRequest
{
    public Guid SportId { get; init; }
    public Guid FacilityId { get; init; }
    public string ClassName { get; init; } = string.Empty;
    public string? ScheduleType { get; init; }
    public DateOnly? StartDate { get; init; }
    public TimeOnly? StartTime { get; init; }
    public DateTimeOffset? ScheduleTime { get; init; }
    public int DurationMinutes { get; init; }
    public int Capacity { get; init; }
    public string? Level { get; init; }
    public string? Room { get; init; }
    public IReadOnlyCollection<DayOfWeek>? DaysOfWeek { get; init; }
    public string? EndMode { get; init; }
    public int? Weeks { get; init; }
}

public sealed record UpdateClassRequest
{
    public Guid SportId { get; init; }
    public Guid FacilityId { get; init; }
    public Guid? CoachId { get; init; }
    public string ClassName { get; init; } = string.Empty;
    public DateTimeOffset ScheduleTime { get; init; }
    public int DurationMinutes { get; init; }
    public int Capacity { get; init; }
    public string? Level { get; init; }
    public string? Room { get; init; }
    public string? Reason { get; init; }
}

public sealed record RejectClassProposalRequest(string? Reason);

public sealed record ClassQueryFilter
{
    public Guid? SportId { get; init; }
    public Guid? FacilityId { get; init; }
    public Guid? CoachId { get; init; }
    public DateTimeOffset? From { get; init; }
    public DateTimeOffset? To { get; init; }
    public string? Level { get; init; }
    public string? Room { get; init; }
    public bool? Status { get; init; }
    public string? ApprovalStatus { get; init; }
}

public sealed record ClassResponse(
    Guid Id,
    Guid? SportId,
    string? SportName,
    Guid? FacilityId,
    string? FacilityName,
    Guid? CoachId,
    string? CoachName,
    Guid? RoomId,
    Guid? SeriesId,
    int? SessionNumber,
    string ClassType,
    string ClassName,
    DateTimeOffset ScheduleTime,
    DateTimeOffset EndsAt,
    int DurationMinutes,
    int ConfiguredCapacity,
    int Capacity,
    int EffectiveCapacity,
    int CurrentEnrolled,
    int AvailableSpots,
    bool Status,
    string ApprovalStatus,
    string? Level,
    string? Room,
    int? RoomMaxCapacity,
    DateTimeOffset CreatedAt);

public sealed record EnrolledMemberSummary(
    Guid UserId,
    string FullName,
    string? MemberCode,
    string BookingStatus);

public sealed record ClassDetailResponse(
    Guid Id,
    Guid? SportId,
    string? SportName,
    Guid? FacilityId,
    string? FacilityName,
    Guid? CoachId,
    string? CoachName,
    Guid? RoomId,
    Guid? SeriesId,
    int? SessionNumber,
    string ClassType,
    string ClassName,
    DateTimeOffset ScheduleTime,
    DateTimeOffset EndsAt,
    int DurationMinutes,
    int ConfiguredCapacity,
    int Capacity,
    int EffectiveCapacity,
    int CurrentEnrolled,
    int AvailableSpots,
    bool Status,
    string ApprovalStatus,
    string? Level,
    string? Room,
    int? RoomMaxCapacity,
    DateTimeOffset CreatedAt,
    IReadOnlyList<EnrolledMemberSummary> EnrolledMembers);

public sealed record ClassActionResponse(
    Guid Id,
    string ApprovalStatus,
    bool Status,
    string Message,
    int AffectedBookings = 0);
