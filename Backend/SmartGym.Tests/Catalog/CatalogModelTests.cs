using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Bookings;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Catalog;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Catalog;

public sealed class CatalogModelTests
{
    [Fact]
    public void SmartGymDbContext_MapsCatalogTablesAndCoexistsWithExistingModules()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"catalog-schema-{Guid.NewGuid()}")
            .Options;

        using var dbContext = new SmartGymDbContext(options);

        var sport = dbContext.Model.FindEntityType(typeof(Sport));
        var facility = dbContext.Model.FindEntityType(typeof(Facility));
        var coachSport = dbContext.Model.FindEntityType(typeof(CoachSport));
        var packageSport = dbContext.Model.FindEntityType(typeof(PackageSport));

        Assert.Equal("public", sport?.GetSchema());
        Assert.Equal("sports", sport?.GetTableName());
        Assert.Equal("image_url", sport?.FindProperty(nameof(Sport.ImageUrl))?.GetColumnName());
        Assert.Equal("status", sport?.FindProperty(nameof(Sport.Status))?.GetColumnName());

        Assert.Equal("public", facility?.GetSchema());
        Assert.Equal("facilities", facility?.GetTableName());
        Assert.Equal("address", facility?.FindProperty(nameof(Facility.Address))?.GetColumnName());
        Assert.True(facility?.FindProperty(nameof(Facility.Address))?.IsNullable);
        Assert.Equal("hotline", facility?.FindProperty(nameof(Facility.Hotline))?.GetColumnName());
        Assert.Equal("image_url", facility?.FindProperty(nameof(Facility.ImageUrl))?.GetColumnName());

        Assert.Equal("public", coachSport?.GetSchema());
        Assert.Equal("coach_sports", coachSport?.GetTableName());
        Assert.Equal("id", coachSport?.FindProperty(nameof(CoachSport.Id))?.GetColumnName());
        Assert.Equal(nameof(CoachSport.Id), coachSport?.FindPrimaryKey()?.Properties.Single().Name);
        Assert.Equal("coach_id", coachSport?.FindProperty(nameof(CoachSport.CoachId))?.GetColumnName());
        Assert.Equal("sport_id", coachSport?.FindProperty(nameof(CoachSport.SportId))?.GetColumnName());
        Assert.Contains(
            coachSport!.GetIndexes(),
            idx => idx.IsUnique
                && idx.Properties.Select(p => p.Name).SequenceEqual([nameof(CoachSport.CoachId), nameof(CoachSport.SportId)]));

        // Ensure Huy's PackageSport mapping remains intact without conflicts.
        Assert.Equal("package_sports", packageSport?.GetTableName());
    }

    [Fact]
    public async Task SportRepository_GetActiveSportPackagesAsync_ReturnsAllActiveLinkedPackageTypes()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"catalog-pricing-{Guid.NewGuid()}")
            .Options;

        var yogaId = Guid.NewGuid();
        var boxingId = Guid.NewGuid();

        await using (var seed = new SmartGymDbContext(options))
        {
            seed.Sports.AddRange(
                new Sport { Id = yogaId, Name = "Yoga", Status = true },
                new Sport { Id = boxingId, Name = "Boxing", Status = true });

            seed.Packages.AddRange(
                new Package
                {
                    Id = "yoga-single",
                    Name = "Yoga Single Sport",
                    PackageType = "single_sport",
                    MonthlyPrice = 300_000m,
                    YearlyPrice = 3_000_000m,
                    Status = true,
                    Sports = [new PackageSport { PackageId = "yoga-single", SportId = yogaId }]
                },
                new Package
                {
                    Id = "all-access",
                    Name = "All Access",
                    PackageType = "all_access",
                    MonthlyPrice = 900_000m,
                    Status = true,
                    Sports = [new PackageSport { PackageId = "all-access", SportId = yogaId }]
                },
                new Package
                {
                    Id = "boxing-only",
                    Name = "Boxing Only",
                    PackageType = "single_sport",
                    MonthlyPrice = 400_000m,
                    Status = true,
                    Sports = [new PackageSport { PackageId = "boxing-only", SportId = boxingId }]
                },
                new Package
                {
                    Id = "yoga-old",
                    Name = "Yoga Archived",
                    PackageType = "single_sport",
                    MonthlyPrice = 200_000m,
                    Status = false,
                    Sports = [new PackageSport { PackageId = "yoga-old", SportId = yogaId }]
                });

            await seed.SaveChangesAsync();
        }

        await using var db = new SmartGymDbContext(options);
        var repository = new SportRepository(db);
        var packages = await repository.GetActiveSportPackagesAsync(yogaId);

        Assert.Equal(2, packages.Count);
        Assert.Equal(["yoga-single", "all-access"], packages.Select(p => p.Id).ToArray());
        Assert.Equal(300_000m, packages[0].MonthlyPrice);
    }

    [Fact]
    public async Task CoachSportRepository_GetQualifiedCoachesBySportAsync_LoadsCoachUserAndFiltersActive()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"catalog-coach-sport-{Guid.NewGuid()}")
            .Options;

        var sportId = Guid.NewGuid();
        var activeUserId = Guid.NewGuid();
        var inactiveUserId = Guid.NewGuid();
        var activeCoachId = Guid.NewGuid();
        var inactiveCoachId = Guid.NewGuid();

        await using (var seed = new SmartGymDbContext(options))
        {
            seed.Sports.Add(new Sport { Id = sportId, Name = "Pilates", Status = true });
            seed.Users.AddRange(
                new User { Id = activeUserId, FullName = "Coach An", Email = "an@smartgym.com", Status = true },
                new User { Id = inactiveUserId, FullName = "Coach Binh", Email = "binh@smartgym.com", Status = false });
            seed.Coaches.AddRange(
                new Coach { Id = activeCoachId, UserId = activeUserId, Specialty = "Pilates", ExperienceYears = 4, Rating = 4.9m, Status = true },
                new Coach { Id = inactiveCoachId, UserId = inactiveUserId, Specialty = "Pilates", ExperienceYears = 2, Rating = 4.5m, Status = true });
            seed.CoachSports.AddRange(
                new CoachSport { CoachId = activeCoachId, SportId = sportId },
                new CoachSport { CoachId = inactiveCoachId, SportId = sportId });

            await seed.SaveChangesAsync();
        }

        await using var db = new SmartGymDbContext(options);
        var repository = new CoachSportRepository(db);

        var activeOnly = await repository.GetQualifiedCoachesBySportAsync(sportId, includeInactiveCoaches: false);
        Assert.Single(activeOnly);
        Assert.Equal("Coach An", activeOnly[0].User.FullName);

        Assert.True(await repository.IsCoachQualifiedAsync(activeCoachId, sportId));
        Assert.False(await repository.IsCoachQualifiedAsync(inactiveCoachId, sportId));
    }

    [Fact]
    public async Task FacilityRepository_HasFutureActiveClassesAsync_IgnoresPastClasses()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"catalog-future-class-{Guid.NewGuid()}")
            .Options;

        var facilityId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;

        await using (var seed = new SmartGymDbContext(options))
        {
            seed.Facilities.Add(new Facility { Id = facilityId, Name = "Room A", Address = "Floor 1", Status = true });
            seed.Classes.Add(new GroupClass(
                Guid.NewGuid(),
                sportId: null,
                coachId: null,
                facilityId: facilityId,
                className: "Yesterday Yoga",
                scheduleTime: now.AddDays(-1),
                durationMinutes: 60,
                capacity: 20));
            await seed.SaveChangesAsync();
        }

        await using var db = new SmartGymDbContext(options);
        var repository = new FacilityRepository(db);

        Assert.False(await repository.HasFutureActiveClassesAsync(facilityId, now));
        Assert.True(await repository.HasAnyReferencesAsync(facilityId));
    }
}
