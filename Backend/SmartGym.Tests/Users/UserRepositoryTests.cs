using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;
using SmartGym.Infrastructure.Users;

namespace SmartGym.Tests.Users;

public sealed class UserRepositoryTests
{
    [Fact]
    public async Task EmailInUseAsync_MatchesCaseAndWhitespaceInsensitively()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"user-email-{Guid.NewGuid()}")
            .Options;
        await using var dbContext = new SmartGymDbContext(options);
        dbContext.Users.Add(new User { FullName = "Existing", Email = "member@example.com" });
        await dbContext.SaveChangesAsync();

        var repository = new UserRepository(dbContext, new TestCurrentUserService());

        var isInUse = await repository.EmailInUseAsync(" MEMBER@EXAMPLE.COM ", Guid.NewGuid());

        Assert.True(isInUse);
    }

    private sealed class TestCurrentUserService : ICurrentUserService
    {
        public Guid? UserId => null;
        public string? Email => null;
        public string? Role => null;
        public bool IsAuthenticated => false;
    }
}
