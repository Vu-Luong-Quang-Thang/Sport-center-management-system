using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Users;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Tests.Users;

public sealed class UserServiceTests
{
    [Fact]
    public async Task UpdateMyProfileAsync_TrimsAndPersistsProfileFields()
    {
        var user = CreateUser(RoleNames.Member);
        var repository = new FakeUserRepository(user);
        var service = CreateService(repository, user.Id, RoleNames.Member);

        var result = await service.UpdateMyProfileAsync(new UpdateMyProfileRequest(
            "  Nguyen Van A  ", "  a@example.com  ", " 0900000000 ", null, null,
            null, null, "  Ho Chi Minh  ", "  Strength  ", "  Beginner  ",
            null, null, null, null));

        Assert.Equal("Nguyen Van A", result.FullName);
        Assert.Equal("a@example.com", result.Email);
        Assert.Equal("0900000000", result.PhoneNumber);
        Assert.Equal("Ho Chi Minh", result.Address);
        Assert.Equal("Strength", result.TrainingGoal);
        Assert.Equal("Beginner", result.TrainingLevel);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Fact]
    public async Task UpdateMyProfileAsync_NonCoachCannotChangeCoachFields()
    {
        var user = CreateUser(RoleNames.Member);
        var repository = new FakeUserRepository(user);
        var service = CreateService(repository, user.Id, RoleNames.Member);

        await Assert.ThrowsAsync<ForbiddenException>(() => service.UpdateMyProfileAsync(
            new UpdateMyProfileRequest("Member", null, null, null, null, null, null, null,
                null, null, "Yoga", null, null, null)));

        Assert.Equal(0, repository.SaveChangesCount);
        Assert.Null(user.CoachProfile);
    }

    [Fact]
    public async Task UpdateMyProfileAsync_CoachCanCreateAndUpdateProfessionalProfile()
    {
        var user = CreateUser(RoleNames.Coach);
        var repository = new FakeUserRepository(user);
        var service = CreateService(repository, user.Id, RoleNames.Coach);

        var result = await service.UpdateMyProfileAsync(new UpdateMyProfileRequest(
            "Coach A", null, null, null, null, null, null, null, null, null,
            " Yoga ", " Level 1 ", 5, " Coaching bio "));

        Assert.Equal("Yoga", result.CoachSpecialties);
        Assert.Equal("Level 1", result.CoachCertifications);
        Assert.Equal(5, result.CoachExperienceYears);
        Assert.Equal("Coaching bio", result.CoachBio);
        Assert.NotNull(user.Coach);
        Assert.Equal("Yoga", user.Coach.Specialty);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Fact]
    public async Task UpdateStatusAsync_RequiresCenterManager()
    {
        var user = CreateUser(RoleNames.Member);
        var repository = new FakeUserRepository(user);
        var service = CreateService(repository, Guid.NewGuid(), RoleNames.Receptionist);

        await Assert.ThrowsAsync<ForbiddenException>(() => service.UpdateStatusAsync(
            user.Id, new UpdateUserStatusRequest(false)));

        Assert.True(user.Status);
        Assert.Equal(0, repository.SaveChangesCount);
    }

    [Fact]
    public async Task UpdateRoleAsync_ManagerAssigningCoachCreatesCoachRecords()
    {
        var user = CreateUser(RoleNames.Member);
        var repository = new FakeUserRepository(user);
        repository.Roles[RoleNames.Coach] = new Role { Name = RoleNames.Coach };
        var service = CreateService(repository, Guid.NewGuid(), RoleNames.CenterManager);

        await service.UpdateRoleAsync(user.Id, new UpdateUserRoleRequest(" Coach "));

        Assert.Equal(RoleNames.Coach, user.Role?.Name);
        Assert.Equal(user.Id, user.Coach?.UserId);
        Assert.Equal(user.Id, user.CoachProfile?.UserId);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    private static User CreateUser(string roleName) => new()
    {
        Id = Guid.NewGuid(),
        FullName = "Test User",
        Status = true,
        Role = new Role { Name = roleName }
    };

    private static UserService CreateService(FakeUserRepository repository, Guid? userId, string? role) =>
        new(repository, new FakeCurrentUserService(userId, role));

    private sealed class FakeCurrentUserService(Guid? userId, string? role) : ICurrentUserService
    {
        public Guid? UserId { get; } = userId;
        public string? Email => null;
        public string? Role { get; } = role;
        public bool IsAuthenticated => UserId.HasValue;
    }

    private sealed class FakeUserRepository(User user) : IUserRepository
    {
        public int SaveChangesCount { get; private set; }
        public bool EmailInUse { get; set; }
        public bool PhoneInUse { get; set; }
        public Dictionary<string, Role> Roles { get; } = new(StringComparer.Ordinal);

        public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
            Task.FromResult<User?>(id == user.Id ? user : null);

        public Task<IReadOnlyList<User>> GetDirectoryAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<User>>([user]);

        public Task<bool> EmailInUseAsync(string email, Guid exceptUserId, CancellationToken cancellationToken = default) =>
            Task.FromResult(EmailInUse);

        public Task<bool> PhoneInUseAsync(string phoneNumber, Guid exceptUserId, CancellationToken cancellationToken = default) =>
            Task.FromResult(PhoneInUse);

        public Task<Role?> GetRoleByNameAsync(string roleName, CancellationToken cancellationToken = default) =>
            Task.FromResult(Roles.GetValueOrDefault(roleName));

        public Task SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            SaveChangesCount++;
            return Task.CompletedTask;
        }
    }
}
