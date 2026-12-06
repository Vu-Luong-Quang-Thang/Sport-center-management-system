using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Foundation;

public sealed class DbContextModelTests
{
    [Fact]
    public void SmartGymDbContext_MapsRolesAndUsersToPublicSnakeCaseSchema()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase(databaseName: $"schema-check-{Guid.NewGuid()}")
            .Options;

        using var dbContext = new SmartGymDbContext(options);

        var roleEntity = dbContext.Model.FindEntityType(typeof(Role));
        var userEntity = dbContext.Model.FindEntityType(typeof(User));
        var coachEntity = dbContext.Model.FindEntityType(typeof(Coach));
        var coachProfileEntity = dbContext.Model.FindEntityType(typeof(CoachProfile));

        Assert.NotNull(roleEntity);
        Assert.NotNull(userEntity);

        Assert.Equal("public", roleEntity.GetSchema());
        Assert.Equal("roles", roleEntity.GetTableName());

        Assert.Equal("public", userEntity.GetSchema());
        Assert.Equal("users", userEntity.GetTableName());
        Assert.Equal("password_hash", userEntity.FindProperty(nameof(User.PasswordHash))?.GetColumnName());
        Assert.True(userEntity.FindProperty(nameof(User.PasswordHash))?.IsNullable);
        Assert.Equal("member_code", userEntity.FindProperty(nameof(User.MemberCode))?.GetColumnName());
        Assert.Equal("role_id", userEntity.FindProperty(nameof(User.RoleId))?.GetColumnName());
        Assert.True(coachEntity?.FindProperty(nameof(Coach.ExperienceYears))?.IsNullable);
        Assert.True(coachEntity?.FindProperty(nameof(Coach.Rating))?.IsNullable);
        Assert.True(coachProfileEntity?.FindProperty(nameof(CoachProfile.ExperienceYears))?.IsNullable);
    }
}
