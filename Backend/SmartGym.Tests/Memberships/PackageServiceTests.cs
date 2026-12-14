using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Memberships;
using SmartGym.Domain.Entities;

namespace SmartGym.Tests.Memberships;

public sealed class PackageServiceTests
{
    [Fact]
    public async Task CreatePackageAsync_TrimsAndCreatesPackageCatalogChildren()
    {
        var repository = new FakePackageRepository();
        var service = new PackageService(repository);
        var sportId = Guid.NewGuid();

        var result = await service.CreatePackageAsync(new PackageWriteRequest
        {
            Id = " yoga ",
            Name = " Yoga Plan ",
            PackageType = " SPORT ",
            MonthlyPrice = 250_000m,
            TierRank = 3,
            FacilityScope = "single_facility",
            ClassDiscountPct = 12.5m,
            Features = [new(" Weekly classes ", true)],
            Benefits = [new("priority_booking", " Priority booking ")],
            SportIds = [sportId, sportId]
        });

        Assert.Equal("yoga", result.Id);
        Assert.Equal("Yoga Plan", result.Name);
        Assert.Equal("sport", result.PackageType);
        Assert.Equal(250_000m, result.MonthlyPrice);
        Assert.Equal(0m, result.YearlyPrice);
        Assert.Equal(3, result.TierRank);
        Assert.Equal("single_facility", result.FacilityScope);
        Assert.Equal(12.5m, result.ClassDiscountPct);
        Assert.True(result.IsActive);
        Assert.Single(result.Features);
        Assert.Equal("Weekly classes", result.Features[0].Text);
        Assert.Single(result.Benefits);
        Assert.Equal("Priority booking", result.Benefits[0].Description);
        Assert.Equal(new[] { sportId }, result.SportIds);
        Assert.Contains("yoga", repository.Items.Keys);
    }

    [Theory]
    [InlineData("single_sport")]
    [InlineData("multi_sport")]
    [InlineData("all_access")]
    [InlineData("membership")]
    [InlineData("sport")]
    public async Task CreatePackageAsync_AcceptsSupportedPackageTypes(string packageType)
    {
        var service = new PackageService(new FakePackageRepository());

        var result = await service.CreatePackageAsync(ValidRequest() with { PackageType = packageType });

        Assert.Equal(packageType, result.PackageType);
    }

    [Fact]
    public async Task DeletePackageAsync_WithExistingSubscriptionsSoftDisablesPackage()
    {
        var package = CreatePackage("gym");
        var repository = new FakePackageRepository(package) { HasSubscriptions = true };
        var service = new PackageService(repository);

        var result = await service.DeletePackageAsync("gym");

        Assert.True(result.SoftDisabled);
        Assert.False(package.Status);
        Assert.Contains("gym", repository.Items.Keys);
        Assert.Equal(0, repository.DeleteCount);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Fact]
    public async Task DeletePackageAsync_WithoutSubscriptionsRemovesPackage()
    {
        var package = CreatePackage("unused");
        var repository = new FakePackageRepository(package);
        var service = new PackageService(repository);

        var result = await service.DeletePackageAsync("unused");

        Assert.False(result.SoftDisabled);
        Assert.DoesNotContain("unused", repository.Items.Keys);
        Assert.Equal(1, repository.DeleteCount);
    }

    [Fact]
    public async Task SuspendPackageAsync_DisablesPackageAndSavesChanges()
    {
        var package = CreatePackage("gym");
        var repository = new FakePackageRepository(package);
        var service = new PackageService(repository);

        var result = await service.SuspendPackageAsync("gym");

        Assert.False(result.IsActive);
        Assert.False(package.Status);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Fact]
    public async Task ReactivatePackageAsync_EnablesPreviouslySuspendedPackage()
    {
        var package = CreatePackage("gym");
        package.Status = false;
        var repository = new FakePackageRepository(package);
        var service = new PackageService(repository);

        var result = await service.ReactivatePackageAsync("gym");

        Assert.True(result.IsActive);
        Assert.True(package.Status);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Fact]
    public async Task GetAllPackagesForManagementAsync_IncludesActiveAndSuspendedPackages()
    {
        var active = CreatePackage("active");
        var suspended = CreatePackage("suspended");
        suspended.Status = false;
        var service = new PackageService(new FakePackageRepository(active, suspended));

        var result = await service.GetAllPackagesForManagementAsync();

        Assert.Equal(2, result.Count);
        Assert.Contains(result, package => package.Id == "active" && package.IsActive);
        Assert.Contains(result, package => package.Id == "suspended" && !package.IsActive);
    }

    [Fact]
    public async Task SuspendPackageAsync_UnknownPackageThrowsNotFound()
    {
        var service = new PackageService(new FakePackageRepository());

        await Assert.ThrowsAsync<NotFoundException>(() => service.SuspendPackageAsync("missing"));
    }

    [Theory]
    [InlineData("other")]
    [InlineData("")]
    public async Task CreatePackageAsync_RejectsInvalidPackageType(string packageType)
    {
        var service = new PackageService(new FakePackageRepository());
        var request = ValidRequest() with { PackageType = packageType };

        await Assert.ThrowsAsync<ArgumentException>(() => service.CreatePackageAsync(request));
    }

    [Fact]
    public async Task CreatePackageAsync_RejectsNegativePrice()
    {
        var service = new PackageService(new FakePackageRepository());
        var request = ValidRequest() with { MonthlyPrice = -1m };

        await Assert.ThrowsAsync<ArgumentException>(() => service.CreatePackageAsync(request));
    }

    [Fact]
    public async Task CreatePackageAsync_MissingPriceIsStoredAsZero()
    {
        var service = new PackageService(new FakePackageRepository());

        var result = await service.CreatePackageAsync(ValidRequest() with { YearlyPrice = null });

        Assert.Equal(0m, result.YearlyPrice);
    }

    [Fact]
    public async Task CreatePackageAsync_RejectsDuplicatePackageId()
    {
        var existing = CreatePackage("gym");
        var service = new PackageService(new FakePackageRepository(existing));

        await Assert.ThrowsAsync<ConflictException>(
            () => service.CreatePackageAsync(ValidRequest() with { Id = "gym" }));
    }

    private static PackageWriteRequest ValidRequest() => new()
    {
        Id = "gym",
        Name = "Gym",
        PackageType = "sport",
        MonthlyPrice = 100_000m
    };

    private static Package CreatePackage(string id) => new()
    {
        Id = id,
        Name = id,
        PackageType = "sport",
        MonthlyPrice = 100_000m,
        Status = true
    };

    private sealed class FakePackageRepository(params Package[] packages) : IPackageRepository
    {
        public Dictionary<string, Package> Items { get; } = packages.ToDictionary(x => x.Id, StringComparer.Ordinal);
        public bool HasSubscriptions { get; set; }
        public int SaveChangesCount { get; private set; }
        public int DeleteCount { get; private set; }

        public Task<IReadOnlyList<Package>> GetActiveAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<Package>>(Items.Values.Where(x => x.Status).ToArray());

        public Task<IReadOnlyList<Package>> GetAllAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<Package>>(Items.Values.ToArray());

        public Task<Package?> GetByIdAsync(
            string id,
            bool includeInactive = false,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(Items.TryGetValue(id, out var package) && (includeInactive || package.Status) ? package : null);

        public Task<bool> HasSubscriptionsAsync(string packageId, CancellationToken cancellationToken = default) =>
            Task.FromResult(HasSubscriptions);

        public Task AddAsync(Package package, CancellationToken cancellationToken = default)
        {
            Items.Add(package.Id, package);
            return Task.CompletedTask;
        }

        public Task SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            SaveChangesCount++;
            return Task.CompletedTask;
        }

        public Task DeleteAsync(Package package, CancellationToken cancellationToken = default)
        {
            DeleteCount++;
            Items.Remove(package.Id);
            return Task.CompletedTask;
        }
    }
}
