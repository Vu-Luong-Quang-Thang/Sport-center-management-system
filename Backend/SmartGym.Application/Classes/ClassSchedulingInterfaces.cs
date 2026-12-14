using SmartGym.Domain.Bookings;

namespace SmartGym.Application.Classes;

public sealed record SportReference(
    Guid Id,
    string Name,
    bool IsActive,
    bool SupportsPrivateClass = false,
    bool RequiresPrivateClass = false);

public sealed record FacilityReference(Guid Id, string Name, bool IsActive);

public sealed record CoachReference(
    Guid Id,
    Guid? UserId,
    string FullName,
    bool IsActive,
    Guid? FacilityId = null);

public sealed record RoomReference(
    Guid Id,
    string Name,
    int MaxCapacity,
    Guid? FacilityId = null,
    bool IsActive = true,
    Guid? SportId = null,
    IReadOnlyList<Guid>? SportIds = null);

public interface IClassService
{
    SchedulePreviewResult PreviewSchedule(SchedulePreviewRequest request);
    Task<SchedulePreviewResult> PreviewScheduleAsync(SchedulePreviewRequest request, CancellationToken cancellationToken = default);
    Task<RoomAvailabilityResponse> GetRoomAvailabilityAsync(
        Guid facilityId,
        Guid roomId,
        DateOnly date,
        Guid? coachId = null,
        Guid? excludeClassId = null,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ClassResponse>> GetClassesAsync(ClassQueryFilter filter, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ClassResponse>> GetAvailableClassesAsync(ClassQueryFilter filter, CancellationToken cancellationToken = default);
    Task<ClassDetailResponse?> GetClassDetailAsync(Guid classId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ClassResponse>> CreateClassesAsync(CreateClassRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ClassResponse>> ProposeClassesAsync(CreateClassProposalRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ClassResponse>> GetMyProposalsAsync(string? approvalStatus = null, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ClassResponse>> GetPendingProposalsAsync(CancellationToken cancellationToken = default);
    Task<ClassActionResponse> WithdrawProposalAsync(Guid classId, CancellationToken cancellationToken = default);
    Task<ClassActionResponse> ApproveClassAsync(Guid classId, CancellationToken cancellationToken = default);
    Task<ClassActionResponse> RejectClassAsync(Guid classId, RejectClassProposalRequest request, CancellationToken cancellationToken = default);
    Task<ClassResponse> UpdateClassAsync(Guid classId, UpdateClassRequest request, CancellationToken cancellationToken = default);
    Task<ClassActionResponse> CancelClassAsync(Guid classId, CancellationToken cancellationToken = default);
}

public interface IClassSchedulingRepository
{
    Task<IReadOnlyList<GroupClass>> QueryClassesAsync(
        ClassQueryFilter filter,
        bool onlyActiveApprovedFuture,
        CancellationToken cancellationToken = default);

    Task<GroupClass?> GetByIdAsync(Guid classId, CancellationToken cancellationToken = default);

    Task<GroupClass?> GetByIdForUpdateAsync(Guid classId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<GroupClass>> GetByCoachIdAsync(
        Guid coachId,
        string? approvalStatus = null,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<GroupClass>> GetApprovedActiveClassesInRangeAsync(
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        Guid? coachId,
        Guid? facilityId,
        Guid? excludeClassId = null,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<GroupClass>> GetBlockingClassesInRangeAsync(
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        Guid? coachId,
        Guid? facilityId,
        Guid? roomId = null,
        Guid? excludeClassId = null,
        bool includePending = false,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Guid>> GetActiveBookedUserIdsAsync(
        Guid classId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ClassBooking>> GetActiveBookingsForClassAsync(
        Guid classId,
        CancellationToken cancellationToken = default);

    Task AddRangeAsync(IReadOnlyCollection<GroupClass> classes, CancellationToken cancellationToken = default);

    Task RemoveAsync(GroupClass groupClass, CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);

    Task<TResult> ExecuteInTransactionAsync<TResult>(
        Func<CancellationToken, Task<TResult>> action,
        CancellationToken cancellationToken = default);

    Task AcquireSchedulingLocksAsync(
        IReadOnlyCollection<Guid> coachIds,
        IReadOnlyCollection<Guid> facilityIds,
        CancellationToken cancellationToken = default);

    Task AcquireSchedulingLocksAsync(
        IReadOnlyCollection<Guid> coachIds,
        IReadOnlyCollection<Guid> facilityIds,
        IReadOnlyCollection<Guid> roomIds,
        CancellationToken cancellationToken = default);
}

public interface ISchedulingReferenceReader
{
    Task<SportReference?> GetSportAsync(Guid sportId, CancellationToken cancellationToken = default);
    Task<FacilityReference?> GetFacilityAsync(Guid facilityId, CancellationToken cancellationToken = default);
    Task<CoachReference?> GetCoachAsync(Guid coachId, CancellationToken cancellationToken = default);
    Task<CoachReference?> GetCoachByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<RoomReference?> GetRoomAsync(Guid roomId, CancellationToken cancellationToken = default);
    Task<bool> IsSportOfferedAtFacilityAsync(Guid facilityId, Guid sportId, CancellationToken cancellationToken = default);
    Task<bool> HasCoachSportSpecializationAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default);

    Task<IReadOnlyDictionary<Guid, string>> GetSportNamesAsync(
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyDictionary<Guid, string>> GetFacilityNamesAsync(
        IReadOnlyCollection<Guid> facilityIds,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyDictionary<Guid, string>> GetCoachNamesAsync(
        IReadOnlyCollection<Guid> coachIds,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyDictionary<Guid, RoomReference>> GetRoomsAsync(
        IReadOnlyCollection<Guid> roomIds,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<EnrolledMemberSummary>> GetEnrolledMembersAsync(
        Guid classId,
        CancellationToken cancellationToken = default);
}

public interface IClassNotificationAndAuditWriter
{
    Task NotifyUsersAsync(
        IReadOnlyCollection<Guid> userIds,
        Guid? senderUserId,
        string title,
        string message,
        string type,
        string targetType,
        Guid targetId,
        CancellationToken cancellationToken = default);

    Task NotifyRoleAsync(
        string roleName,
        Guid? senderUserId,
        string title,
        string message,
        string type,
        string targetType,
        Guid targetId,
        CancellationToken cancellationToken = default);

    Task WriteAuditAsync(
        Guid? actorUserId,
        string action,
        Guid entityId,
        object? oldValue,
        object? newValue,
        CancellationToken cancellationToken = default);
}
