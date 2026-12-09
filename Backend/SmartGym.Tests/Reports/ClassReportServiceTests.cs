using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Reports;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Tests.Reports;

public sealed class ClassReportServiceTests
{
    private static readonly FakeTimeProvider FixedClock = new(new DateTimeOffset(2026, 12, 9, 1, 0, 0, TimeSpan.Zero)); // 2026-12-09 08:00 UTC+7

    [Fact]
    public async Task GetReportAsync_DefaultsToLast30DaysInVietnamTime()
    {
        var repo = new FakeClassReportRepository();
        var service = new ClassReportService(repo, new ClassReportExporter(), FixedClock);

        var result = await service.GetReportAsync(new ClassReportQuery());

        Assert.Equal(new DateOnly(2026, 11, 10), result.FromDate);
        Assert.Equal(new DateOnly(2026, 12, 9), result.ToDate);
        Assert.Equal(new DateTime(2026, 11, 9, 17, 0, 0, DateTimeKind.Utc), repo.LastFromUtc);
        Assert.Equal(new DateTime(2026, 12, 9, 17, 0, 0, DateTimeKind.Utc), repo.LastToUtc);
    }

    [Fact]
    public async Task GetReportAsync_AppliesSportFacilityRoomAndApprovalFilters()
    {
        var yogaId = Guid.NewGuid();
        var boxingId = Guid.NewGuid();
        var centralId = Guid.NewGuid();
        var westId = Guid.NewGuid();

        var repo = new FakeClassReportRepository
        {
            Records =
            [
                new ClassReportRecord(
                    Guid.NewGuid(), "Yoga A1", yogaId, "Yoga", centralId, "Central", "Studio A",
                    null, null, new DateTimeOffset(2026, 12, 5, 2, 0, 0, TimeSpan.Zero), 60, 20, 15, true, "approved"),
                new ClassReportRecord(
                    Guid.NewGuid(), "Yoga A2", yogaId, "Yoga", centralId, "Central", "Studio B",
                    null, null, new DateTimeOffset(2026, 12, 5, 4, 0, 0, TimeSpan.Zero), 60, 20, 10, true, "approved"),
                new ClassReportRecord(
                    Guid.NewGuid(), "Boxing A1", boxingId, "Boxing", centralId, "Central", "Studio A",
                    null, null, new DateTimeOffset(2026, 12, 5, 6, 0, 0, TimeSpan.Zero), 60, 16, 8, true, "approved"),
                new ClassReportRecord(
                    Guid.NewGuid(), "Yoga Pending", yogaId, "Yoga", centralId, "Central", "Studio A",
                    null, null, new DateTimeOffset(2026, 12, 6, 2, 0, 0, TimeSpan.Zero), 60, 20, 0, true, "pending"),
                new ClassReportRecord(
                    Guid.NewGuid(), "Yoga West", yogaId, "Yoga", westId, "West", "Studio A",
                    null, null, new DateTimeOffset(2026, 12, 6, 2, 0, 0, TimeSpan.Zero), 60, 20, 5, true, "approved")
            ]
        };

        var service = new ClassReportService(repo, new ClassReportExporter(), FixedClock);

        var filtered = await service.GetReportAsync(new ClassReportQuery(
            From: "2026-12-01",
            To: "2026-12-09",
            SportId: yogaId,
            FacilityId: centralId,
            Room: " studio a ",
            ApprovalStatus: "APPROVED"));

        Assert.Equal(1, filtered.TotalClasses);
        Assert.Equal(1, filtered.ActiveClasses);
        Assert.Equal(20, filtered.Capacity);
        Assert.Equal(15, filtered.CurrentEnrolled);
        Assert.Equal(75m, filtered.OccupancyPercent);
        Assert.Equal("studio a", filtered.Filters.Room);
        Assert.Equal("Studio A", filtered.ClassFillRates[0].Room);
        Assert.Equal("approved", filtered.Filters.ApprovalStatus);
    }

    [Fact]
    public async Task GetReportAsync_SupportsIsoDateTimeStrings()
    {
        var repo = new FakeClassReportRepository();
        var service = new ClassReportService(repo, new ClassReportExporter(), FixedClock);

        var summary = await service.GetReportAsync(new ClassReportQuery(
            From: "2026-12-01T00:00:00Z",
            To: "2026-12-08T12:00:00Z"));

        Assert.Equal(new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc), summary.FromUtc);
        Assert.Equal(new DateTime(2026, 12, 8, 12, 0, 0, DateTimeKind.Utc), summary.ToUtc);
    }

    [Theory]
    [InlineData("2026-12-10", "2026-12-05")] // from > to
    [InlineData("2024-01-01", "2026-12-09")] // > 731 days
    [InlineData("2026-12-05T10:00:00Z", "2026-12-05T10:00:00Z")] // to == from
    [InlineData("not-a-date", "2026-12-09")] // invalid date
    public async Task GetReportAsync_RejectsInvalidDateRanges(string from, string to)
    {
        var service = new ClassReportService(new FakeClassReportRepository(), new ClassReportExporter(), FixedClock);

        await Assert.ThrowsAsync<ValidationException>(() =>
            service.GetReportAsync(new ClassReportQuery(From: from, To: to)));
    }

    [Fact]
    public async Task GetReportAsync_And_Export_RejectInvalidFiltersAndFormats()
    {
        var service = new ClassReportService(new FakeClassReportRepository(), new ClassReportExporter(), FixedClock);

        await Assert.ThrowsAsync<ValidationException>(() =>
            service.GetReportAsync(new ClassReportQuery(SportId: Guid.Empty)));
        await Assert.ThrowsAsync<ValidationException>(() =>
            service.GetReportAsync(new ClassReportQuery(FacilityId: Guid.Empty)));
        await Assert.ThrowsAsync<ValidationException>(() =>
            service.GetReportAsync(new ClassReportQuery(ApprovalStatus: "invalid_state")));
        await Assert.ThrowsAsync<ValidationException>(() =>
            service.ExportReportAsync(new ClassReportQuery(), "docx"));
    }

    private sealed class FakeClassReportRepository : IClassReportRepository
    {
        public IReadOnlyList<ClassReportRecord> Records { get; init; } = [];
        public DateTime LastFromUtc { get; private set; }
        public DateTime LastToUtc { get; private set; }

        public Task<IReadOnlyList<ClassReportRecord>> GetClassesInRangeAsync(
            DateTime fromUtc,
            DateTime toUtc,
            CancellationToken cancellationToken = default)
        {
            LastFromUtc = fromUtc;
            LastToUtc = toUtc;
            return Task.FromResult(Records);
        }
    }

    private sealed class FakeTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}
