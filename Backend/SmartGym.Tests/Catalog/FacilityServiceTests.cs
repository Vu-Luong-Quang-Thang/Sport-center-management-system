using SmartGym.Application.Common;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Facilities;
using SmartGym.Domain.Bookings;
using SmartGym.Domain.Entities;

namespace SmartGym.Tests.Catalog;

public sealed class FacilityServiceTests
{
    [Fact]
    public async Task CreateFacilityAsync_UsesSafeDefaultAddressAndRejectsDuplicateName()
    {
        var repo = new FakeFacilityRepository();
        var service = new FacilityService(repo);

        var created = await service.CreateFacilityAsync(new FacilityWriteRequest
        {
            Name = "  Studio A  ",
            Address = "   ",
            Hotline = " 0901234567 "
        });

        Assert.Equal("Studio A", created.Name);
        Assert.Equal("Chưa cập nhật", created.Address);
        Assert.Equal("0901234567", created.Hotline);
        Assert.True(created.IsActive);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.CreateFacilityAsync(new FacilityWriteRequest { Name = "studio a" }));
    }

    [Fact]
    public async Task DeactivateFacilityAsync_WhenFutureClassesExist_ThrowsConflict()
    {
        var facility = new Facility { Id = Guid.NewGuid(), Name = "Main Hall", Address = "Floor 2", Status = true };
        var repo = new FakeFacilityRepository(facility) { HasFutureClasses = true };
        var service = new FacilityService(repo);

        await Assert.ThrowsAsync<ConflictException>(() => service.DeactivateFacilityAsync(facility.Id));
        Assert.True(facility.Status);
    }

    [Fact]
    public async Task DeleteFacilityAsync_WithPastReferences_SoftDisablesFacility()
    {
        var facility = new Facility { Id = Guid.NewGuid(), Name = "Main Hall", Address = "Floor 2", Status = true };
        var repo = new FakeFacilityRepository(facility) { HasReferences = true };
        var service = new FacilityService(repo);

        var result = await service.DeleteFacilityAsync(facility.Id);

        Assert.True(result.SoftDisabled);
        Assert.False(facility.Status);
        Assert.Equal(0, repo.DeleteCount);
    }

    [Fact]
    public async Task GetFacilityAsync_WhenDatabaseAddressIsNull_ReturnsDefaultAddressFallback()
    {
        var facility = new Facility { Id = Guid.NewGuid(), Name = "Branch Null Address", Address = null, Status = true };
        var repo = new FakeFacilityRepository(facility);
        var service = new FacilityService(repo);

        var result = await service.GetFacilityAsync(facility.Id);

        Assert.Equal("Chưa cập nhật", result.Address);
    }

    [Fact]
    public void FacilityConflictValidator_EnforcesSingleAndConcurrentCapacityRules()
    {
        var start = new DateTimeOffset(2026, 12, 10, 2, 0, 0, TimeSpan.Zero);
        var existing = new GroupClass(
            Guid.NewGuid(),
            sportId: Guid.NewGuid(),
            coachId: Guid.NewGuid(),
            facilityId: Guid.NewGuid(),
            className: "Morning Yoga",
            scheduleTime: start,
            durationMinutes: 60,
            capacity: 15);

        Assert.True(FacilityConflictValidator.IsBlockingClass(existing));
        Assert.True(FacilityConflictValidator.IntervalsOverlap(start, start.AddHours(1), start.AddMinutes(30), start.AddMinutes(90)));
        Assert.False(FacilityConflictValidator.IntervalsOverlap(start, start.AddHours(1), start.AddHours(1), start.AddHours(2)));

        // Single-class room rejects any overlapping blocking class.
        var singleSlotError = FacilityConflictValidator.ValidateSlot([existing], requestedCapacity: 10, maxConcurrentClasses: 1);
        Assert.NotNull(singleSlotError);

        // Multi-class facility allows up to maxConcurrentClasses within totalCapacity.
        Assert.Null(FacilityConflictValidator.ValidateSlot([existing], requestedCapacity: 10, maxConcurrentClasses: 2, totalCapacity: 30));
        Assert.NotNull(FacilityConflictValidator.ValidateSlot([existing], requestedCapacity: 20, maxConcurrentClasses: 2, totalCapacity: 30));
    }

    [Fact]
    public void CenterTime_ConvertsUtcToVietnamUtcPlus7()
    {
        var utc = new DateTimeOffset(2026, 12, 10, 2, 30, 0, TimeSpan.Zero);

        var local = CenterTime.ToLocal(utc);
        var vnOffset = CenterTime.ToVietnamOffset(utc);

        Assert.Equal(9, local.Hour);
        Assert.Equal(30, local.Minute);
        Assert.Equal(TimeSpan.FromHours(7), vnOffset.Offset);
        Assert.Equal(9, vnOffset.Hour);
    }

    private sealed class FakeFacilityRepository(params Facility[] seed) : IFacilityRepository
    {
        public Dictionary<Guid, Facility> Items { get; } = seed.ToDictionary(x => x.Id);
        public bool HasFutureClasses { get; set; }
        public bool HasReferences { get; set; }
        public int DeleteCount { get; private set; }

        public Task<IReadOnlyList<Facility>> GetAllAsync(bool includeInactive = false, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<Facility>>(
                Items.Values.Where(x => includeInactive || x.Status).OrderBy(x => x.Name).ToArray());

        public Task<Facility?> GetByIdAsync(Guid id, bool includeInactive = false, CancellationToken cancellationToken = default) =>
            Task.FromResult(Items.TryGetValue(id, out var facility) && (includeInactive || facility.Status) ? facility : null);

        public Task<bool> NameExistsAsync(string normalizedLowerName, Guid? excludeFacilityId = null, CancellationToken cancellationToken = default) =>
            Task.FromResult(Items.Values.Any(x =>
                x.Name.ToLowerInvariant() == normalizedLowerName
                && (excludeFacilityId is null || x.Id != excludeFacilityId.Value)));

        public Task<bool> HasFutureActiveClassesAsync(Guid facilityId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default) =>
            Task.FromResult(HasFutureClasses);

        public Task<bool> HasAnyReferencesAsync(Guid facilityId, CancellationToken cancellationToken = default) =>
            Task.FromResult(HasReferences);

        public Task AddAsync(Facility facility, CancellationToken cancellationToken = default)
        {
            Items[facility.Id] = facility;
            return Task.CompletedTask;
        }

        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;

        public Task DeleteAsync(Facility facility, CancellationToken cancellationToken = default)
        {
            DeleteCount++;
            Items.Remove(facility.Id);
            return Task.CompletedTask;
        }
    }
}
