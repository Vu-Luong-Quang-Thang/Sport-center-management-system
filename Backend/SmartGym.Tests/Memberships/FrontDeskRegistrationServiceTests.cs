using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Memberships;
using SmartGym.Application.Users;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Tests.Memberships;

public sealed class FrontDeskRegistrationServiceTests
{
    [Fact]
    public async Task RegisterAsync_CreatesMemberSubscriptionAndAuditThroughAtomicRepository()
    {
        var role = new Role { Name = RoleNames.Member };
        var users = new FakeUserRepository(role);
        var package = new Package { Id = "gym", Name = "Gym", PackageType = "sport", MonthlyPrice = 100_000m, Status = true };
        var registrations = new FakeRegistrationRepository();
        var service = CreateService(users, new FakePackageRepository(package), registrations, RoleNames.Receptionist);

        var result = await service.RegisterAsync(new FrontDeskRegistrationRequest
        {
            FullName = " New Member ",
            PhoneNumber = " 0900000000 ",
            Email = " New.Member@Example.COM ",
            PackageId = "gym",
            BillingPeriod = "monthly",
            PaymentMethod = "cash"
        });

        Assert.Equal("New Member", result.FullName);
        Assert.StartsWith("MEM-", result.MemberCode);
        Assert.Single(registrations.Users);
        Assert.Single(registrations.Subscriptions);
        Assert.Single(registrations.Audits);
        Assert.Equal(role.Id, registrations.Users[0].RoleId);
        Assert.Equal("new.member@example.com", registrations.Users[0].Email);
        Assert.Equal("new.member@example.com", users.LastEmailChecked);
        Assert.Null(registrations.Users[0].PasswordHash);
    }

    [Fact]
    public async Task RegisterAsync_WhenAtomicRepositoryFailsLeavesNoRecords()
    {
        var users = new FakeUserRepository(new Role { Name = RoleNames.Member });
        var package = new Package { Id = "gym", Name = "Gym", PackageType = "sport", MonthlyPrice = 100_000m, Status = true };
        var registrations = new FakeRegistrationRepository { FailDuringCommit = true };
        var service = CreateService(users, new FakePackageRepository(package), registrations, RoleNames.Receptionist);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.RegisterAsync(new FrontDeskRegistrationRequest
        {
            FullName = "New Member",
            PhoneNumber = "0900000000",
            Email = "new.member@example.com",
            PackageId = "gym",
            BillingPeriod = "monthly"
        }));

        Assert.Empty(registrations.Users);
        Assert.Empty(registrations.Subscriptions);
        Assert.Empty(registrations.Audits);
    }

    [Fact]
    public async Task RegisterAsync_RequiresEmailForFirstPasswordSetup()
    {
        var users = new FakeUserRepository(new Role { Name = RoleNames.Member });
        var package = new Package { Id = "gym", Name = "Gym", PackageType = "sport", MonthlyPrice = 100_000m, Status = true };
        var registrations = new FakeRegistrationRepository();
        var service = CreateService(users, new FakePackageRepository(package), registrations, RoleNames.Receptionist);

        var error = await Assert.ThrowsAsync<ArgumentException>(() => service.RegisterAsync(new FrontDeskRegistrationRequest
        {
            FullName = "New Member",
            PhoneNumber = "0900000000",
            PackageId = "gym",
            BillingPeriod = "monthly"
        }));

        Assert.Contains("Email bắt buộc", error.Message);
        Assert.Empty(registrations.Users);
        Assert.Empty(registrations.Subscriptions);
    }

    [Fact]
    public async Task RegisterAsync_MemberRoleCannotRegisterAtFrontDesk()
    {
        var users = new FakeUserRepository(new Role { Name = RoleNames.Member });
        var package = new Package { Id = "gym", Name = "Gym", PackageType = "sport", MonthlyPrice = 100_000m, Status = true };
        var registrations = new FakeRegistrationRepository();
        var service = CreateService(users, new FakePackageRepository(package), registrations, RoleNames.Member);

        await Assert.ThrowsAsync<SmartGym.Application.Common.Exceptions.ForbiddenException>(() => service.RegisterAsync(new FrontDeskRegistrationRequest()));
        Assert.Empty(registrations.Users);
    }

    private static FrontDeskRegistrationService CreateService(
        FakeUserRepository users,
        FakePackageRepository packages,
        FakeRegistrationRepository registrations,
        string role) => new(users, packages, registrations, new FakeCurrentUserService(Guid.NewGuid(), role));

    private sealed class FakeCurrentUserService(Guid? userId, string role) : ICurrentUserService
    {
        public Guid? UserId { get; } = userId;
        public string? Email => null;
        public string? Role { get; } = role;
        public bool IsAuthenticated => UserId.HasValue;
    }

    private sealed class FakeUserRepository(Role memberRole) : IUserRepository
    {
        public string? LastEmailChecked { get; private set; }
        public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult<User?>(null);
        public Task<IReadOnlyList<User>> GetDirectoryAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<User>>([]);
        public Task<bool> EmailInUseAsync(string email, Guid exceptUserId, CancellationToken cancellationToken = default)
        {
            LastEmailChecked = email;
            return Task.FromResult(false);
        }
        public Task<bool> PhoneInUseAsync(string phoneNumber, Guid exceptUserId, CancellationToken cancellationToken = default) => Task.FromResult(false);
        public Task<Role?> GetRoleByNameAsync(string roleName, CancellationToken cancellationToken = default) => Task.FromResult(roleName == RoleNames.Member ? memberRole : null);
        public Task AddAsync(User user, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakePackageRepository(Package package) : IPackageRepository
    {
        public Task<IReadOnlyList<Package>> GetActiveAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<Package>>([package]);
        public Task<IReadOnlyList<Package>> GetAllAsync(CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<Package>>([package]);
        public Task<Package?> GetByIdAsync(string id, bool includeInactive = false, CancellationToken cancellationToken = default) => Task.FromResult(id == package.Id && (includeInactive || package.Status) ? package : null);
        public Task<bool> HasSubscriptionsAsync(string packageId, CancellationToken cancellationToken = default) => Task.FromResult(false);
        public Task AddAsync(Package item, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task DeleteAsync(Package item, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeRegistrationRepository : IFrontDeskRegistrationRepository
    {
        public bool FailDuringCommit { get; set; }
        public List<User> Users { get; } = [];
        public List<Subscription> Subscriptions { get; } = [];
        public List<AuditLog> Audits { get; } = [];

        public Task RegisterAtomicallyAsync(User user, Subscription subscription, AuditLog auditLog, CancellationToken cancellationToken = default)
        {
            if (FailDuringCommit) throw new InvalidOperationException("Simulated failure before transaction commit.");
            Users.Add(user);
            Subscriptions.Add(subscription);
            Audits.Add(auditLog);
            return Task.CompletedTask;
        }
    }
}
