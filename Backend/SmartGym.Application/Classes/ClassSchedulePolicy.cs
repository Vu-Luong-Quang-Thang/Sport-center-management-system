namespace SmartGym.Application.Classes;

public sealed class ClassSchedulePolicy
{
    public const int MinDurationMinutes = 30;
    public const int MaxDurationMinutes = 180;
    public const int MinWeeks = 1;
    public const int MaxWeeks = 24;
    public const int MaxSpanDays = 180;
    public const int MinSessions = 1;
    public const int MaxSessions = 72;

    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);
    private static readonly TimeOnly OpeningTime = new(6, 0);
    private static readonly TimeOnly ClosingTime = new(22, 0);

    public SchedulePreviewResult Preview(
        SchedulePreviewRequest request,
        DateTimeOffset nowUtc,
        bool requireLeadTime24Hours = true)
    {
        ArgumentNullException.ThrowIfNull(request);

        var errors = ValidateBaseRequest(request, nowUtc, requireLeadTime24Hours);
        if (errors.Count > 0)
            return Invalid(errors);

        var scheduleType = request.ScheduleType.Trim().ToUpperInvariant();
        if (scheduleType == "ONE_TIME")
        {
            var session = CreateSession(1, request.StartDate, request.StartTime, request.DurationMinutes);
            return new SchedulePreviewResult(true, [], [session], request.StartDate, 1);
        }

        errors.AddRange(ValidateRecurringRequest(request));
        if (errors.Count > 0)
            return Invalid(errors);

        var selectedDays = request.DaysOfWeek!.ToHashSet();
        if (!selectedDays.Contains(request.StartDate.DayOfWeek))
        {
            errors.Add("start_date phải là ngày diễn ra Buổi 1 và thuộc days_of_week.");
            return Invalid(errors);
        }

        var sessions = GenerateRecurringSessions(request, selectedDays);
        if (sessions.Count == 0)
            return Invalid(["Không thể sinh buổi học nào từ lịch đã chọn."]);

        return new SchedulePreviewResult(
            true,
            [],
            sessions,
            DateOnly.FromDateTime(sessions[^1].StartAt.Date),
            sessions.Count);
    }

    public IReadOnlyList<string> ValidateSingleSessionWindow(
        DateTimeOffset scheduleTime,
        int durationMinutes,
        DateTimeOffset nowUtc,
        bool requireLeadTime24Hours = false)
    {
        var (startDate, startTime) = ToCenterDateAndTime(scheduleTime);
        return ValidateBaseRequest(
            new SchedulePreviewRequest
            {
                ScheduleType = "ONE_TIME",
                StartDate = startDate,
                StartTime = startTime,
                DurationMinutes = durationMinutes
            },
            nowUtc,
            requireLeadTime24Hours);
    }

    public static (DateOnly Date, TimeOnly Time) ToCenterDateAndTime(DateTimeOffset value)
    {
        var centerLocal = value.ToOffset(VietnamOffset);
        return (DateOnly.FromDateTime(centerLocal.Date), TimeOnly.FromTimeSpan(centerLocal.TimeOfDay));
    }

    private static List<string> ValidateBaseRequest(
        SchedulePreviewRequest request,
        DateTimeOffset nowUtc,
        bool requireLeadTime24Hours)
    {
        var errors = new List<string>();
        var scheduleType = request.ScheduleType?.Trim().ToUpperInvariant();
        if (scheduleType is not ("ONE_TIME" or "RECURRING"))
            errors.Add("schedule_type chỉ nhận ONE_TIME hoặc RECURRING.");

        if (request.DurationMinutes is < MinDurationMinutes or > MaxDurationMinutes)
            errors.Add("duration_minutes phải trong khoảng 30 đến 180 phút.");

        if (request.StartDate == default)
            errors.Add("start_date và start_time là bắt buộc.");

        if (errors.Count == 0)
        {
            var startMinute = request.StartTime.Hour * 60 + request.StartTime.Minute;
            var endMinute = startMinute + request.DurationMinutes;
            var openingMinute = OpeningTime.Hour * 60 + OpeningTime.Minute;
            var closingMinute = ClosingTime.Hour * 60 + ClosingTime.Minute;

            if (startMinute < openingMinute || endMinute > closingMinute)
                errors.Add("Toàn bộ buổi học phải nằm trong khung 06:00 đến 22:00.");
        }

        if (errors.Count > 0)
            return errors;

        var firstStartUtc = CreateSession(1, request.StartDate, request.StartTime, request.DurationMinutes)
            .StartAt.ToUniversalTime();
        var utcNow = nowUtc.ToUniversalTime();

        if (requireLeadTime24Hours)
        {
            if (firstStartUtc < utcNow.AddHours(24))
                errors.Add("Buổi 1 phải bắt đầu sau thời điểm tạo ít nhất 24 giờ.");
        }
        else if (firstStartUtc <= utcNow)
        {
            errors.Add("Buổi 1 phải bắt đầu sau thời điểm hiện tại.");
        }

        return errors;
    }

    private static List<string> ValidateRecurringRequest(SchedulePreviewRequest request)
    {
        var errors = new List<string>();
        if (request.DaysOfWeek == null || request.DaysOfWeek.Count == 0)
            errors.Add("days_of_week là bắt buộc cho lịch RECURRING.");

        var endMode = ResolveEndMode(request);
        switch (endMode)
        {
            case ScheduleEndModes.ByWeeks:
                if (!request.Weeks.HasValue)
                    errors.Add("weeks là bắt buộc cho lịch RECURRING theo tuần.");
                else if (request.Weeks is < MinWeeks or > MaxWeeks)
                    errors.Add("weeks phải trong khoảng 1 đến 24.");
                break;

            case ScheduleEndModes.ByEndDate:
                if (!request.EndDate.HasValue)
                    errors.Add("end_date là bắt buộc khi chọn kết thúc theo ngày.");
                else if (request.EndDate.Value < request.StartDate)
                    errors.Add("end_date không được nhỏ hơn start_date.");
                else if (request.EndDate.Value.DayNumber - request.StartDate.DayNumber > MaxSpanDays)
                    errors.Add($"Khoảng ngày lặp không được vượt quá {MaxSpanDays} ngày.");
                break;

            case ScheduleEndModes.BySessions:
                if (!request.TotalSessions.HasValue)
                    errors.Add("total_sessions là bắt buộc khi chọn kết thúc theo tổng số buổi.");
                else if (request.TotalSessions is < MinSessions or > MaxSessions)
                    errors.Add($"total_sessions phải trong khoảng {MinSessions} đến {MaxSessions}.");
                break;

            default:
                errors.Add("end_mode chỉ hỗ trợ BY_WEEKS, BY_END_DATE hoặc BY_SESSIONS.");
                break;
        }

        return errors;
    }

    private static List<ScheduledSessionPreview> GenerateRecurringSessions(
        SchedulePreviewRequest request,
        HashSet<DayOfWeek> selectedDays)
    {
        var result = new List<ScheduledSessionPreview>();
        var endMode = ResolveEndMode(request);

        switch (endMode)
        {
            case ScheduleEndModes.ByWeeks:
            {
                var finalDate = request.StartDate.AddDays(request.Weeks!.Value * 7 - 1);
                for (var date = request.StartDate; date <= finalDate; date = date.AddDays(1))
                {
                    if (selectedDays.Contains(date.DayOfWeek))
                        result.Add(CreateSession(result.Count + 1, date, request.StartTime, request.DurationMinutes));
                }
                break;
            }

            case ScheduleEndModes.ByEndDate:
            {
                var finalDate = request.EndDate!.Value;
                for (var date = request.StartDate; date <= finalDate; date = date.AddDays(1))
                {
                    if (selectedDays.Contains(date.DayOfWeek))
                        result.Add(CreateSession(result.Count + 1, date, request.StartTime, request.DurationMinutes));
                }
                break;
            }

            case ScheduleEndModes.BySessions:
            {
                var targetSessions = request.TotalSessions!.Value;
                var maxSearchDate = request.StartDate.AddDays(MaxSessions * 7);
                for (var date = request.StartDate; date <= maxSearchDate && result.Count < targetSessions; date = date.AddDays(1))
                {
                    if (selectedDays.Contains(date.DayOfWeek))
                        result.Add(CreateSession(result.Count + 1, date, request.StartTime, request.DurationMinutes));
                }
                break;
            }
        }

        return result;
    }

    public static string ResolveEndMode(SchedulePreviewRequest request)
    {
        if (!string.IsNullOrWhiteSpace(request.EndMode))
            return request.EndMode.Trim().ToUpperInvariant();
        if (request.EndDate.HasValue)
            return ScheduleEndModes.ByEndDate;
        if (request.TotalSessions.HasValue)
            return ScheduleEndModes.BySessions;
        return ScheduleEndModes.ByWeeks;
    }

    private static ScheduledSessionPreview CreateSession(
        int number,
        DateOnly date,
        TimeOnly time,
        int durationMinutes)
    {
        var localStart = date.ToDateTime(time, DateTimeKind.Unspecified);
        var startAt = new DateTimeOffset(localStart, VietnamOffset);
        return new ScheduledSessionPreview(number, startAt, startAt.AddMinutes(durationMinutes));
    }

    private static SchedulePreviewResult Invalid(IReadOnlyList<string> errors) =>
        new(false, errors, [], null, 0);
}
