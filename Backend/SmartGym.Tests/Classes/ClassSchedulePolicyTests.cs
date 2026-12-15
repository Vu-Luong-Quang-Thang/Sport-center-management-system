using SmartGym.Application.Classes;

namespace SmartGym.Tests.Classes;

public sealed class ClassSchedulePolicyTests
{
    private readonly ClassSchedulePolicy _policy = new();
    private static readonly DateTimeOffset Now = new(2026, 11, 1, 0, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Recurring_by_weeks_generates_every_selected_day()
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday, DayOfWeek.Thursday],
            EndMode = "BY_WEEKS",
            Weeks = 4,
        }, Now);

        Assert.True(result.IsValid);
        Assert.Equal(8, result.TotalSessions);
        Assert.Equal(new DateOnly(2026, 11, 26), result.CalculatedEndDate);
        Assert.All(result.Sessions, session => Assert.Equal(TimeSpan.FromHours(7), session.StartAt.Offset));
    }

    [Fact]
    public void Recurring_missing_weeks_is_rejected()
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday, DayOfWeek.Thursday],
            EndMode = "BY_WEEKS",
        }, Now);

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, error => error.Contains("weeks là bắt buộc"));
    }

    [Fact]
    public void Recurring_rejects_unsupported_end_mode()
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday, DayOfWeek.Thursday],
            EndMode = "BY_YEAR",
            Weeks = 4,
        }, Now);

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, error => error.Contains("BY_WEEKS, BY_END_DATE hoặc BY_SESSIONS"));
    }

    [Fact]
    public void Recurring_by_end_date_generates_matching_days_inclusive()
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday, DayOfWeek.Thursday],
            EndMode = "BY_END_DATE",
            EndDate = new DateOnly(2026, 11, 16),
        }, Now);

        Assert.True(result.IsValid);
        Assert.Equal(5, result.TotalSessions);
        Assert.Equal(new DateOnly(2026, 11, 16), result.CalculatedEndDate);
    }

    [Fact]
    public void Recurring_by_end_date_rejects_missing_or_invalid_range()
    {
        var missing = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday],
            EndMode = "BY_END_DATE",
        }, Now);
        Assert.False(missing.IsValid);
        Assert.Contains(missing.Errors, e => e.Contains("end_date là bắt buộc"));

        var earlier = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday],
            EndMode = "BY_END_DATE",
            EndDate = new DateOnly(2026, 11, 1),
        }, Now);
        Assert.False(earlier.IsValid);
        Assert.Contains(earlier.Errors, e => e.Contains("end_date không được nhỏ hơn start_date"));

        var tooLong = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday],
            EndMode = "BY_END_DATE",
            EndDate = new DateOnly(2026, 11, 2).AddDays(181),
        }, Now);
        Assert.False(tooLong.IsValid);
        Assert.Contains(tooLong.Errors, e => e.Contains("180 ngày"));
    }

    [Fact]
    public void Recurring_by_sessions_generates_exact_session_count()
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday, DayOfWeek.Thursday],
            EndMode = "BY_SESSIONS",
            TotalSessions = 5,
        }, Now);

        Assert.True(result.IsValid);
        Assert.Equal(5, result.TotalSessions);
        Assert.Equal(new DateOnly(2026, 11, 16), result.CalculatedEndDate);
    }

    [Fact]
    public void Recurring_by_sessions_allows_weekly_up_to_72_sessions()
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday],
            EndMode = "BY_SESSIONS",
            TotalSessions = 72,
        }, Now);

        Assert.True(result.IsValid);
        Assert.Equal(72, result.TotalSessions);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(73)]
    public void Recurring_rejects_total_sessions_out_of_range(int invalidTotalSessions)
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday],
            EndMode = "BY_SESSIONS",
            TotalSessions = invalidTotalSessions,
        }, Now);

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, e => e.Contains("total_sessions phải trong khoảng 1 đến 72"));
    }

    [Fact]
    public void One_time_schedule_generates_exactly_one_session()
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "ONE_TIME",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
        }, Now);

        Assert.True(result.IsValid);
        Assert.Single(result.Sessions);
        Assert.Equal(1, result.TotalSessions);
    }

    [Fact]
    public void First_session_exactly_24_hours_ahead_is_allowed()
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "ONE_TIME",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(7, 0),
            DurationMinutes = 60,
        }, Now);

        Assert.True(result.IsValid);
    }

    [Fact]
    public void First_session_less_than_24_hours_ahead_is_rejected_when_lead_time_required()
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "ONE_TIME",
            StartDate = new DateOnly(2026, 11, 1),
            StartTime = new TimeOnly(18, 0),
            DurationMinutes = 60,
        }, Now, requireLeadTime24Hours: true);

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, error => error.Contains("24 giờ"));
    }

    [Fact]
    public void Manager_short_notice_future_session_is_allowed_when_lead_time_not_required()
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "ONE_TIME",
            StartDate = new DateOnly(2026, 11, 1),
            StartTime = new TimeOnly(18, 0),
            DurationMinutes = 60,
        }, Now, requireLeadTime24Hours: false);

        Assert.True(result.IsValid);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(25)]
    public void Recurring_rejects_weeks_out_of_range(int invalidWeeks)
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 2),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday],
            EndMode = "BY_WEEKS",
            Weeks = invalidWeeks,
        }, Now);

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, error => error.Contains("weeks phải trong khoảng 1 đến 24"));
    }

    [Fact]
    public void Recurring_rejects_start_date_outside_selected_days()
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2026, 11, 3),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday],
            EndMode = "BY_WEEKS",
            Weeks = 2,
        }, Now);

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, error => error.Contains("Buổi 1"));
    }

    [Theory]
    [InlineData(5, 0, 60)]
    [InlineData(21, 0, 90)]
    [InlineData(23, 30, 60)]
    [InlineData(8, 0, 20)]
    [InlineData(8, 0, 181)]
    public void Preview_rejects_sessions_outside_operating_rules(int hour, int minute, int duration)
    {
        var result = _policy.Preview(new SchedulePreviewRequest
        {
            ScheduleType = "ONE_TIME",
            StartDate = new DateOnly(2026, 11, 3),
            StartTime = new TimeOnly(hour, minute),
            DurationMinutes = duration,
        }, Now);

        Assert.False(result.IsValid);
    }
}
