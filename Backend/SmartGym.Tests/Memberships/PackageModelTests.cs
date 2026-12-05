using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Memberships;

public sealed class PackageModelTests
{
    [Fact]
    public void SmartGymDbContext_MapsPackageCatalogTablesAndColumns()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"package-schema-{Guid.NewGuid()}")
            .Options;
        using var dbContext = new SmartGymDbContext(options);

        var package = dbContext.Model.FindEntityType(typeof(Package));
        var feature = dbContext.Model.FindEntityType(typeof(PackageFeature));
        var benefit = dbContext.Model.FindEntityType(typeof(MembershipBenefit));
        var sport = dbContext.Model.FindEntityType(typeof(PackageSport));

        Assert.Equal("packages", package?.GetTableName());
        Assert.Equal("package_features", feature?.GetTableName());
        Assert.Equal("membership_benefits", benefit?.GetTableName());
        Assert.Equal("package_sports", sport?.GetTableName());
        Assert.Equal("package_type", package?.FindProperty(nameof(Package.PackageType))?.GetColumnName());
        Assert.Equal("package_id", feature?.FindProperty(nameof(PackageFeature.PackageId))?.GetColumnName());
        Assert.Equal("benefit_type", benefit?.FindProperty(nameof(MembershipBenefit.BenefitType))?.GetColumnName());
        Assert.Equal("sport_id", sport?.FindProperty(nameof(PackageSport.SportId))?.GetColumnName());
    }
}
