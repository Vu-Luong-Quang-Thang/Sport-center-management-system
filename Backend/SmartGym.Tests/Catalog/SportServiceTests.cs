using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Sports;
using SmartGym.Domain.Entities;

namespace SmartGym.Tests.Catalog;

public sealed class SportServiceTests
{
    [Fact]
    public async Task CreateSportAsync_TrimsFieldsAndRejectsCaseInsensitiveDuplicates()
    {
        var repo = new FakeSportRepository();
        var service = new SportService(repo);

        var created = await service.CreateSportAsync(new SportWriteRequest
        {
            Name = "  Boxing  ",
            Description = "  High intensity  ",
            ImageUrl = " https://cdn.example.com/boxing.png "
        });

        Assert.Equal("Boxing", created.Name);
        Assert.Equal("High intensity", created.Description);
        Assert.Equal("https://cdn.example.com/boxing.png", created.ImageUrl);
        Assert.True(created.IsActive);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.CreateSportAsync(new SportWriteRequest { Name = "boxing" }));
    }

    [Fact]
    public async Task DeactivateSportAsync_WhenFutureActiveClassExists_ThrowsConflict()
    {
        var sport = new Sport { Id = Guid.NewGuid(), Name = "Yoga", Status = true };
        var repo = new FakeSportRepository(sport) { HasFutureClasses = true };
        var service = new SportService(repo);

        await Assert.ThrowsAsync<ConflictException>(() => service.DeactivateSportAsync(sport.Id));
        Assert.True(sport.Status);
    }

    [Fact]
    public async Task UpdateSportAsync_WhenDeactivatingWithFutureClasses_ThrowsConflict()
    {
        var sport = new Sport { Id = Guid.NewGuid(), Name = "Yoga", Status = true };
        var repo = new FakeSportRepository(sport) { HasFutureClasses = true };
        var service = new SportService(repo);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.UpdateSportAsync(sport.Id, new SportWriteRequest { Name = "Yoga", IsActive = false }));
        Assert.True(sport.Status);
    }

    [Fact]
    public async Task DeleteSportAsync_WithHistoricalReferences_SoftDisablesInsteadOfHardDelete()
    {
        var sport = new Sport { Id = Guid.NewGuid(), Name = "Swimming", Status = true };
        var repo = new FakeSportRepository(sport) { HasReferences = true };
        var service = new SportService(repo);

        var result = await service.DeleteSportAsync(sport.Id);

        Assert.True(result.SoftDisabled);
        Assert.False(sport.Status);
        Assert.Equal(0, repo.DeleteCount);
        Assert.Equal(1, repo.SaveChangesCount);
    }

    [Fact]
    public async Task DeleteSportAsync_WhenUnreferenced_RemovesRecord()
    {
        var sport = new Sport { Id = Guid.NewGuid(), Name = "Temporary Sport", Status = true };
        var repo = new FakeSportRepository(sport);
        var service = new SportService(repo);

        var result = await service.DeleteSportAsync(sport.Id);

        Assert.False(result.SoftDisabled);
        Assert.Equal(1, repo.DeleteCount);
        Assert.DoesNotContain(sport.Id, repo.Items.Keys);
    }

    [Fact]
    public async Task GetSportPricingAsync_ReturnsLinkedActiveSportPackages()
    {
        var sport = new Sport { Id = Guid.NewGuid(), Name = "Yoga", Status = true };
        var repo = new FakeSportRepository(sport)
        {
            ActiveSportPackages =
            [
                new Package
                {
                    Id = "yoga-monthly",
                    Name = "Yoga Monthly",
                    PackageType = "single_sport",
                    MonthlyPrice = 350_000m,
                    YearlyPrice = 3_500_000m,
                    Status = true
                }
            ]
        };
        var service = new SportService(repo);

        var pricing = await service.GetSportPricingAsync(sport.Id);

        Assert.Equal(sport.Id, pricing.SportId);
        Assert.Equal("Yoga", pricing.SportName);
        Assert.Single(pricing.Packages);
        Assert.Equal("yoga-monthly", pricing.Packages[0].PackageId);
        Assert.Equal("single_sport", pricing.Packages[0].PackageType);
        Assert.Equal(350_000m, pricing.Packages[0].MonthlyPrice);
    }

    private sealed class FakeSportRepository(params Sport[] seed) : ISportRepository
    {
        public Dictionary<Guid, Sport> Items { get; } = seed.ToDictionary(x => x.Id);
        public bool HasFutureClasses { get; set; }
        public bool HasReferences { get; set; }
        public IReadOnlyList<Package> ActiveSportPackages { get; set; } = [];
        public int SaveChangesCount { get; private set; }
        public int DeleteCount { get; private set; }

        public Task<IReadOnlyList<Sport>> GetAllAsync(bool includeInactive = false, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<Sport>>(
                Items.Values.Where(x => includeInactive || x.Status).OrderBy(x => x.Name).ToArray());

        public Task<Sport?> GetByIdAsync(Guid id, bool includeInactive = false, CancellationToken cancellationToken = default) =>
            Task.FromResult(Items.TryGetValue(id, out var sport) && (includeInactive || sport.Status) ? sport : null);

        public Task<IReadOnlyList<Sport>> GetByIdsAsync(IReadOnlyCollection<Guid> ids, bool includeInactive = false, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<Sport>>(
                Items.Values.Where(x => ids.Contains(x.Id) && (includeInactive || x.Status)).ToArray());

        public Task<bool> NameExistsAsync(string normalizedLowerName, Guid? excludeSportId = null, CancellationToken cancellationToken = default) =>
            Task.FromResult(Items.Values.Any(x =>
                x.Name.ToLowerInvariant() == normalizedLowerName
                && (excludeSportId is null || x.Id != excludeSportId.Value)));

        public Task<bool> HasFutureActiveClassesAsync(Guid sportId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default) =>
            Task.FromResult(HasFutureClasses);

        public Task<bool> HasAnyReferencesAsync(Guid sportId, CancellationToken cancellationToken = default) =>
            Task.FromResult(HasReferences);

        public Task<IReadOnlyList<Package>> GetActiveSportPackagesAsync(Guid sportId, CancellationToken cancellationToken = default) =>
            Task.FromResult(ActiveSportPackages);

        public Task AddAsync(Sport sport, CancellationToken cancellationToken = default)
        {
            Items[sport.Id] = sport;
            return Task.CompletedTask;
        }

        public Task SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            SaveChangesCount++;
            return Task.CompletedTask;
        }

        public Task DeleteAsync(Sport sport, CancellationToken cancellationToken = default)
        {
            DeleteCount++;
            Items.Remove(sport.Id);
            return Task.CompletedTask;
        }
    }
}
