namespace SmartGym.Application.Classes;

/// <summary>Supported recurring end modes for class scheduling.</summary>
public static class ScheduleEndModes
{
    public const string ByWeeks = "BY_WEEKS";
    public const string ByEndDate = "BY_END_DATE";
    public const string BySessions = "BY_SESSIONS";
}

/// <summary>Request payload to preview single or recurring class sessions and optionally check DB conflicts.</summary>
public sealed record SchedulePreviewRequest
{
    public string ScheduleType { get; init; } = "ONE_TIME";
    public DateOnly StartDate { get; init; }
    public TimeOnly StartTime { get; init; }
    public int DurationMinutes { get; init; }
    public IReadOnlyCollection<DayOfWeek>? DaysOfWeek { get; init; }
    public string? EndMode { get; init; }
    public int? Weeks { get; init; }
    public DateOnly? EndDate { get; init; }
    public int? TotalSessions { get; init; }
    public Guid? FacilityId { get; init; }
    public Guid? RoomId { get; init; }
    public Guid? CoachId { get; init; }
    public string? Room { get; init; }
    public Guid? ExcludeClassId { get; init; }
}

/// <summary>Describes a room or coach conflict detected for a specific scheduled session.</summary>
public sealed record ScheduleConflictDetail(
    int SessionNumber,
    string ConflictType,
    Guid ConflictingClassId,
    string ConflictingClassName,
    string? RoomName,
    string? CoachName,
    DateTimeOffset StartAt,
    DateTimeOffset EndAt,
    string ApprovalStatus,
    string Message);

/// <summary>Single session generated during schedule preview.</summary>
public sealed record ScheduledSessionPreview(
    int SessionNumber,
    DateTimeOffset StartAt,
    DateTimeOffset EndAt,
    bool HasConflict = false,
    IReadOnlyList<ScheduleConflictDetail>? Conflicts = null);

/// <summary>Result of schedule validation, generated sessions, and conflict evaluation.</summary>
public sealed record SchedulePreviewResult(
    bool IsValid,
    IReadOnlyList<string> Errors,
    IReadOnlyList<ScheduledSessionPreview> Sessions,
    DateOnly? CalculatedEndDate,
    int TotalSessions,
    bool HasConflicts = false,
    int ConflictCount = 0,
    IReadOnlyList<ScheduleConflictDetail>? Conflicts = null);

public sealed record CreateClassRequest
{
    public Guid SportId { get; init; }
    public Guid FacilityId { get; init; }
    public Guid? CoachId { get; init; }
    public Guid? RoomId { get; init; }
    public string? ClassType { get; init; }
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
    public DateOnly? EndDate { get; init; }
    public int? TotalSessions { get; init; }
}

public sealed record CreateClassProposalRequest
{
    public Guid SportId { get; init; }
    public Guid FacilityId { get; init; }
    public Guid? RoomId { get; init; }
    public string? ClassType { get; init; }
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
    public DateOnly? EndDate { get; init; }
    public int? TotalSessions { get; init; }
}

public sealed record UpdateClassRequest
{
    public Guid SportId { get; init; }
    public Guid FacilityId { get; init; }
    public Guid? CoachId { get; init; }
    public Guid? RoomId { get; init; }
    public string? ClassType { get; init; }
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
    public Guid? RoomId { get; init; }
    public string? ClassType { get; init; }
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

/// <summary>Represents a free time window within a room's operating hours on a given date.</summary>
public sealed record RoomAvailabilitySlot(
    DateTimeOffset StartAt,
    DateTimeOffset EndAt,
    string StartTime,
    string EndTime,
    int DurationMinutes);

/// <summary>Represents a scheduled or pending class blocking a room or coach during a date.</summary>
public sealed record RoomBusySlot(
    Guid ClassId,
    string ClassName,
    string? SportName,
    string? CoachName,
    string ApprovalStatus,
    string ConflictSource,
    DateTimeOffset StartAt,
    DateTimeOffset EndAt,
    string StartTime,
    string EndTime);

/// <summary>Daily availability timeline for a room (and optionally a coach) between 06:00 and 22:00 UTC+7.</summary>
public sealed record RoomAvailabilityResponse(
    Guid FacilityId,
    string FacilityName,
    Guid RoomId,
    string RoomName,
    int RoomMaxCapacity,
    DateOnly Date,
    string OpeningTime,
    string ClosingTime,
    IReadOnlyList<RoomBusySlot> BusySlots,
    IReadOnlyList<RoomAvailabilitySlot> FreeSlots);
