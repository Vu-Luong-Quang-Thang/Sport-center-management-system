using SmartGym.Domain.Common;

namespace SmartGym.Domain.Bookings;

public sealed partial class GroupClass
{
    public DateTimeOffset CreatedAt { get; private set; } = DateTimeOffset.UtcNow;
    public string? Level { get; private set; }
    public string? Room { get; private set; }

    public static GroupClass CreateScheduled(
        Guid sportId,
        Guid? coachId,
        Guid facilityId,
        string className,
        DateTimeOffset scheduleTimeUtc,
        int durationMinutes,
        int capacity,
        string approvalStatus,
        string? level = null,
        string? room = null,
        DateTimeOffset? createdAtUtc = null)
    {
        if (sportId == Guid.Empty)
            throw new DomainException("SportId is required.");
        if (facilityId == Guid.Empty)
            throw new DomainException("FacilityId is required.");

        var normalizedName = NormalizeRequiredText(className, "Class name", 200);
        var normalizedApproval = NormalizeApprovalStatus(approvalStatus);
        var normalizedLevel = NormalizeOptionalText(level, "Level", 50);
        var normalizedRoom = NormalizeOptionalText(room, "Room", 100);

        if (durationMinutes <= 0)
            throw new DomainException("DurationMinutes must be greater than 0.");
        if (capacity <= 0)
            throw new DomainException("Capacity must be greater than 0.");

        return new GroupClass
        {
            Id = Guid.NewGuid(),
            SportId = sportId,
            CoachId = coachId,
            FacilityId = facilityId,
            ClassName = normalizedName,
            ScheduleTime = scheduleTimeUtc.ToUniversalTime(),
            DurationMinutes = durationMinutes,
            Capacity = capacity,
            CurrentEnrolled = 0,
            Status = true,
            CreatedAt = (createdAtUtc ?? DateTimeOffset.UtcNow).ToUniversalTime(),
            Level = normalizedLevel,
            Room = normalizedRoom,
            ApprovalStatus = normalizedApproval
        };
    }

    public void Approve(DateTimeOffset nowUtc)
    {
        if (!Status)
            throw new DomainException("Cancelled class cannot be approved.");
        if (!string.Equals(ApprovalStatus, "pending", StringComparison.OrdinalIgnoreCase))
            throw new DomainException("Only pending class proposals can be approved.");
        if (ScheduleTime <= nowUtc.ToUniversalTime())
            throw new DomainException("Cannot approve a class whose start time has already passed.");

        ApprovalStatus = "approved";
    }

    public void Reject()
    {
        if (!string.Equals(ApprovalStatus, "pending", StringComparison.OrdinalIgnoreCase))
            throw new DomainException("Only pending class proposals can be rejected.");

        ApprovalStatus = "rejected";
        Status = false;
    }

    public void UpdateAndReschedule(
        Guid sportId,
        Guid? coachId,
        Guid facilityId,
        string className,
        DateTimeOffset scheduleTimeUtc,
        int durationMinutes,
        int capacity,
        string? level,
        string? room)
    {
        if (!Status)
            throw new DomainException("Cannot update a cancelled class.");
        if (!string.Equals(ApprovalStatus, "approved", StringComparison.OrdinalIgnoreCase))
            throw new DomainException("Only approved classes can be updated.");
        if (sportId == Guid.Empty)
            throw new DomainException("SportId is required.");
        if (facilityId == Guid.Empty)
            throw new DomainException("FacilityId is required.");
        if (durationMinutes <= 0)
            throw new DomainException("DurationMinutes must be greater than 0.");
        if (capacity <= 0)
            throw new DomainException("Capacity must be greater than 0.");
        if (capacity < CurrentEnrolled)
            throw new DomainException($"Capacity cannot be smaller than current enrolled count ({CurrentEnrolled}).");

        SportId = sportId;
        CoachId = coachId;
        FacilityId = facilityId;
        ClassName = NormalizeRequiredText(className, "Class name", 200);
        ScheduleTime = scheduleTimeUtc.ToUniversalTime();
        DurationMinutes = durationMinutes;
        Capacity = capacity;
        Level = NormalizeOptionalText(level, "Level", 50);
        Room = NormalizeOptionalText(room, "Room", 100);
    }

    public void CancelClass()
    {
        Status = false;
        CurrentEnrolled = 0;
    }

    private static string NormalizeApprovalStatus(string approvalStatus)
    {
        var normalized = approvalStatus?.Trim().ToLowerInvariant();
        if (normalized is not ("approved" or "pending"))
            throw new DomainException("ApprovalStatus must be 'approved' or 'pending'.");
        return normalized;
    }

    private static string NormalizeRequiredText(string value, string fieldName, int maxLength)
    {
        var trimmed = value?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmed))
            throw new DomainException($"{fieldName} is required.");
        if (trimmed.Length > maxLength)
            throw new DomainException($"{fieldName} must not exceed {maxLength} characters.");
        return trimmed;
    }

    private static string? NormalizeOptionalText(string? value, string fieldName, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;
        var trimmed = value.Trim();
        if (trimmed.Length > maxLength)
            throw new DomainException($"{fieldName} must not exceed {maxLength} characters.");
        return trimmed;
    }
}
