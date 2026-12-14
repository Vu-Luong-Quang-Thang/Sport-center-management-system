using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Facilities;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Sports;

public sealed class CoachSportService(
    ICoachSportRepository coachSports,
    ISportRepository sports,
    IFacilityCatalogRepository? facilityCatalog = null,
    TimeProvider? timeProvider = null) : ICoachSportService
{
    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;

    public async Task<IReadOnlyList<SportCoachSummaryResponse>> GetCoachesAsync(
        bool includeInactive = false,
        bool includeEmail = false,
        Guid? facilityId = null,
        CancellationToken cancellationToken = default)
    {
        var allCoaches = await coachSports.GetAllCoachesAsync(includeInactive, facilityId, cancellationToken);
        return allCoaches.Select(c => MapCoachSummary(c, includeEmail)).ToArray();
    }

    public async Task<CoachSportAssignmentResponse> GetCoachSportsAsync(
        Guid coachId,
        bool includeInactiveSports = false,
        CancellationToken cancellationToken = default)
    {
        var coach = await coachSports.GetCoachByIdAsync(coachId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy huấn luyện viên.");

        var assigned = await coachSports.GetAssignedSportsAsync(coachId, includeInactiveSports, cancellationToken);
        return MapAssignment(coach, assigned);
    }

    public async Task<IReadOnlyList<SportCoachSummaryResponse>> GetSportCoachesAsync(
        Guid sportId,
        bool includeInactiveCoaches = false,
        bool includeEmail = false,
        Guid? facilityId = null,
        CancellationToken cancellationToken = default)
    {
        var sport = await sports.GetByIdAsync(sportId, includeInactive: includeInactiveCoaches, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ môn thể thao.");

        var qualified = await coachSports.GetQualifiedCoachesBySportAsync(
            sport.Id,
            includeInactiveCoaches,
            facilityId,
            cancellationToken);
        return qualified.Select(c => MapCoachSummary(c, includeEmail)).ToArray();
    }

    public async Task<CoachQualificationResponse> IsCoachQualifiedAsync(
        Guid coachId,
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        if (coachId == Guid.Empty)
            throw new ArgumentException("CoachId không hợp lệ.");
        if (sportId == Guid.Empty)
            throw new ArgumentException("SportId không hợp lệ.");

        var qualified = await coachSports.IsCoachQualifiedAsync(coachId, sportId, cancellationToken);
        return new CoachQualificationResponse(coachId, sportId, qualified);
    }

    public async Task<CoachSportAssignmentResponse> ReplaceCoachSportsAsync(
        Guid coachId,
        AssignCoachSportsRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var coach = await RequireActiveCoachAsync(coachId, cancellationToken);

        var requestedIds = (request.SportIds ?? []).Distinct().ToArray();
        if (requestedIds.Any(id => id == Guid.Empty))
        {
            throw new ArgumentException("Danh sách SportIds chứa giá trị không hợp lệ.");
        }

        var currentSports = await coachSports.GetAssignedSportsAsync(coachId, includeInactiveSports: true, cancellationToken);
        var existingInactiveIds = currentSports
            .Where(s => !s.Status)
            .Select(s => s.Id)
            .ToHashSet();

        // Only allow newly assigning active sports, while allowing already-assigned inactive sports
        // to be preserved (both active-only payloads and union payloads keep historical inactive links intact).
        var idsRequiringActiveCheck = requestedIds
            .Where(id => !existingInactiveIds.Contains(id))
            .ToArray();

        if (idsRequiringActiveCheck.Length > 0)
        {
            var activeSports = await sports.GetByIdsAsync(idsRequiringActiveCheck, includeInactive: false, cancellationToken);
            if (activeSports.Count != idsRequiringActiveCheck.Length)
            {
                throw new NotFoundException("Một hoặc nhiều bộ môn không tồn tại hoặc đã ngừng hoạt động.");
            }

            await EnsureSportsOfferedAtCoachFacilityAsync(coach, activeSports, cancellationToken);
        }

        var finalIds = requestedIds
            .Concat(existingInactiveIds)
            .Distinct()
            .ToArray();
        var finalSet = finalIds.ToHashSet();
        var nowUtc = _timeProvider.GetUtcNow();

        foreach (var removed in currentSports.Where(s => s.Status && !finalSet.Contains(s.Id)))
        {
            if (await coachSports.HasFutureActiveClassesAsync(coachId, removed.Id, nowUtc, cancellationToken))
            {
                throw new ConflictException(
                    $"Không thể gỡ chuyên môn '{removed.Name}' vì huấn luyện viên vẫn còn lớp học sắp diễn ra ở bộ môn này.");
            }
        }

        await coachSports.ReplaceAssignmentsAsync(coachId, finalIds, cancellationToken);
        var updated = await coachSports.GetAssignedSportsAsync(coachId, includeInactiveSports: true, cancellationToken);
        return MapAssignment(coach, updated);
    }

    public async Task<CoachSportAssignmentResponse> AssignSportToCoachAsync(
        Guid coachId,
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        if (sportId == Guid.Empty)
            throw new ArgumentException("SportId không hợp lệ.");

        var coach = await RequireActiveCoachAsync(coachId, cancellationToken);
        var sport = await sports.GetByIdAsync(sportId, includeInactive: false, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ môn thể thao đang hoạt động.");

        await EnsureSportsOfferedAtCoachFacilityAsync(coach, [sport], cancellationToken);

        await coachSports.AddAssignmentAsync(coach.Id, sport.Id, cancellationToken);
        var updated = await coachSports.GetAssignedSportsAsync(coach.Id, includeInactiveSports: false, cancellationToken);
        return MapAssignment(coach, updated);
    }

    public async Task RemoveSportFromCoachAsync(
        Guid coachId,
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        if (sportId == Guid.Empty)
            throw new ArgumentException("SportId không hợp lệ.");

        var coach = await coachSports.GetCoachByIdAsync(coachId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy huấn luyện viên.");

        var nowUtc = _timeProvider.GetUtcNow();
        if (await coachSports.HasFutureActiveClassesAsync(coach.Id, sportId, nowUtc, cancellationToken))
        {
            throw new ConflictException(
                "Không thể gỡ chuyên môn bộ môn này vì huấn luyện viên vẫn còn lớp học sắp diễn ra.");
        }

        var removed = await coachSports.RemoveAssignmentAsync(coach.Id, sportId, cancellationToken);
        if (!removed)
        {
            throw new NotFoundException("Huấn luyện viên chưa được gán bộ môn này.");
        }
    }

    private async Task<Coach> RequireActiveCoachAsync(Guid coachId, CancellationToken cancellationToken)
    {
        var coach = await coachSports.GetCoachByIdAsync(coachId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy huấn luyện viên.");

        if (!coach.Status || (coach.User is not null && !coach.User.Status))
        {
            throw new ConflictException("Huấn luyện viên đang ở trạng thái tạm ngừng hoạt động.");
        }

        return coach;
    }

    private async Task EnsureSportsOfferedAtCoachFacilityAsync(
        Coach coach,
        IReadOnlyList<Sport> requestedActiveSports,
        CancellationToken cancellationToken)
    {
        if (facilityCatalog is null || requestedActiveSports.Count == 0)
        {
            return;
        }

        if (!coach.FacilityId.HasValue)
        {
            throw new ConflictException(
                "Huấn luyện viên chưa được gán cơ sở trực thuộc. Vui lòng gán cơ sở cho HLV trước khi phân công bộ môn.");
        }

        var offeredSportIds = await facilityCatalog.GetActiveFacilitySportIdsAsync(
            coach.FacilityId.Value,
            cancellationToken);

        var notOffered = requestedActiveSports
            .Where(s => !offeredSportIds.Contains(s.Id))
            .Select(s => s.Name)
            .ToArray();

        if (notOffered.Length > 0)
        {
            var facilityLabel = coach.Facility?.Name ?? "cơ sở trực thuộc";
            throw new ConflictException(
                $"Không thể gán bộ môn không được tổ chức tại {facilityLabel}: {string.Join(", ", notOffered)}.");
        }
    }

    private static SportCoachSummaryResponse MapCoachSummary(Coach c, bool includeEmail) => new(
        c.Id,
        c.UserId,
        c.User?.FullName ?? string.Empty,
        includeEmail ? c.User?.Email : null,
        c.Specialty,
        c.ExperienceYears,
        c.Rating,
        c.Status && (c.User?.Status ?? true),
        c.FacilityId,
        c.Facility?.Name);

    private static CoachSportAssignmentResponse MapAssignment(Coach coach, IReadOnlyList<Sport> assignedSports) => new(
        coach.Id,
        coach.UserId,
        coach.User?.FullName ?? string.Empty,
        coach.Status && (coach.User?.Status ?? true),
        assignedSports.Select(SportService.Map).ToArray(),
        coach.FacilityId,
        coach.Facility?.Name);
}
