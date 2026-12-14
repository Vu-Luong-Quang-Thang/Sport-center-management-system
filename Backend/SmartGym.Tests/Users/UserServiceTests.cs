using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Users;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using System.Text.Json;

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
            "  Nguyen Van A  ", "  A@EXAMPLE.COM  ", " 0900000000 ", null, null,
            null, null, "  Ho Chi Minh  ", "  WEIGHT_LOSS  ", "  Beginner  ",
            null, null, null, null));

        Assert.Equal("Nguyen Van A", result.FullName);
        Assert.Equal("a@example.com", result.Email);
        Assert.Equal("a@example.com", repository.LastEmailChecked);
        Assert.Equal("0900000000", result.PhoneNumber);
        Assert.Equal("Ho Chi Minh", result.Address);
        Assert.Equal(TrainingGoals.WeightLoss, result.TrainingGoal);
        Assert.Equal(TrainingLevels.Beginner, result.TrainingLevel);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Fact]
    public async Task UpdateMyProfileAsync_ExplicitNullClearsOptionalValues()
    {
        var user = CreateUser(RoleNames.Member);
        user.PhoneNumber = "0900000000";
        user.Address = "Old address";
        user.TrainingGoal = "Old goal";
        user.TrainingLevel = "Intermediate";
        var repository = new FakeUserRepository(user);
        var service = CreateService(repository, user.Id, RoleNames.Member);
        var request = JsonSerializer.Deserialize<UpdateMyProfileRequest>("""
            {"fullName":"Test User","phoneNumber":null,"address":"  ","trainingGoal":null}
            """, JsonSerializerOptions.Web)!;

        var result = await service.UpdateMyProfileAsync(request);

        Assert.Null(result.PhoneNumber);
        Assert.Null(result.Address);
        Assert.Null(result.TrainingGoal);
        Assert.Equal("Intermediate", result.TrainingLevel);
    }

    [Fact]
    public async Task UpdateMyProfileAsync_OmittedOptionalValuesRemainUnchanged()
    {
        var user = CreateUser(RoleNames.Member);
        user.Email = "member@example.com";
        user.PhoneNumber = "0900000000";
        user.Address = "Keep this address";
        user.TrainingGoal = "Keep this goal";
        var service = CreateService(new FakeUserRepository(user), user.Id, RoleNames.Member);

        await service.UpdateMyProfileAsync(new UpdateMyProfileRequest { FullName = "Updated Name" });

        Assert.Equal("member@example.com", user.Email);
        Assert.Equal("0900000000", user.PhoneNumber);
        Assert.Equal("Keep this address", user.Address);
        Assert.Equal("Keep this goal", user.TrainingGoal);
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

    [Theory]
    [InlineData("unknown_goal", "trainingGoal")]
    [InlineData("expert", "trainingLevel")]
    public async Task UpdateMyProfileAsync_RejectsUnsupportedTrainingOptions(string value, string field)
    {
        var user = CreateUser(RoleNames.Member);
        var repository = new FakeUserRepository(user);
        var service = CreateService(repository, user.Id, RoleNames.Member);
        var request = field == "trainingGoal"
            ? new UpdateMyProfileRequest { FullName = "Member", TrainingGoal = value }
            : new UpdateMyProfileRequest { FullName = "Member", TrainingLevel = value };

        await Assert.ThrowsAsync<ArgumentException>(() => service.UpdateMyProfileAsync(request));

        Assert.Equal(0, repository.SaveChangesCount);
        Assert.Null(user.TrainingGoal);
        Assert.Null(user.TrainingLevel);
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
        Assert.NotEqual(Guid.Empty, user.Coach.Id);
        Assert.Equal("Yoga", user.Coach.Specialty);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Fact]
    public async Task UpdateMyProfileAsync_NewCoachProfileInitializesDatabaseDefaultFields()
    {
        var user = CreateUser(RoleNames.Coach);
        var repository = new FakeUserRepository(user);
        var service = CreateService(repository, user.Id, RoleNames.Coach);

        await service.UpdateMyProfileAsync(new UpdateMyProfileRequest(
            "Coach A", null, null, null, null, null, null, null, null, null,
            " Yoga ", null, null, null));

        Assert.Equal(0, user.Coach?.ExperienceYears);
        Assert.Equal(0m, user.Coach?.Rating);
        Assert.Equal(0, user.CoachProfile?.ExperienceYears);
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
        Assert.NotEqual(Guid.Empty, user.Coach?.Id);
        Assert.Equal(user.Id, user.CoachProfile?.UserId);
        Assert.Equal(0, user.Coach?.ExperienceYears);
        Assert.Equal(0m, user.Coach?.Rating);
        Assert.Equal(0, user.CoachProfile?.ExperienceYears);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Fact]
    public async Task CreateStaffAccountAsync_ManagerCreatesPasswordlessCoachAndCoachProfile()
    {
        var manager = CreateUser(RoleNames.CenterManager);
        var repository = new FakeUserRepository(manager);
        repository.Roles[RoleNames.Coach] = new Role { Name = RoleNames.Coach };
        var service = CreateService(repository, manager.Id, RoleNames.CenterManager);

        var result = await service.CreateStaffAccountAsync(new CreateStaffAccountRequest(
            "Coach New", "coach.new@example.com", RoleNames.Coach, "0900000000"));

        var created = Assert.Single(repository.CreatedUsers);
        Assert.Equal(created.Id, result.Id);
        Assert.Equal(RoleNames.Coach, result.Role);
        Assert.Null(created.PasswordHash);
        Assert.NotNull(created.Coach);
        Assert.NotNull(created.CoachProfile);
    }

    [Fact]
    public async Task CreateStaffAccountAsync_NonManagerCannotCreateStaff()
    {
        var receptionist = CreateUser(RoleNames.Receptionist);
        var repository = new FakeUserRepository(receptionist);
        repository.Roles[RoleNames.Coach] = new Role { Name = RoleNames.Coach };
        var service = CreateService(repository, receptionist.Id, RoleNames.Receptionist);

        await Assert.ThrowsAsync<ForbiddenException>(() => service.CreateStaffAccountAsync(
            new CreateStaffAccountRequest("Coach New", "coach.new@example.com", RoleNames.Coach)));

        Assert.Empty(repository.CreatedUsers);
    }

    [Fact]
    public async Task UpdateManagedUserProfileAsync_ManagerUpdatesUserAndCoachProfile()
    {
        var coach = CreateUser(RoleNames.Coach);
        coach.Email = "coach@example.com";
        coach.CoachProfile = new CoachProfile { UserId = coach.Id, ExperienceYears = 0 };
        coach.Coach = new Coach { UserId = coach.Id, ExperienceYears = 0, Rating = 0m, Status = true };
        var repository = new FakeUserRepository(coach);
        var manager = CreateUser(RoleNames.CenterManager);
        var service = CreateService(repository, manager.Id, RoleNames.CenterManager);

        var updated = await service.UpdateManagedUserProfileAsync(coach.Id, new UpdateMyProfileRequest(
            "  Coach Edited  ", "COACH@EXAMPLE.COM", "0900000000", null, null, "female",
            null, "  Center 1  ", null, null, " Yoga ", " Level 2 ", 7, "  Bio  "));

        Assert.Equal("Coach Edited", updated.FullName);
        Assert.Equal("coach@example.com", updated.Email);
        Assert.Equal("Center 1", updated.Address);
        Assert.Equal("Yoga", updated.CoachSpecialties);
        Assert.Equal("Level 2", updated.CoachCertifications);
        Assert.Equal(7, coach.Coach?.ExperienceYears);
        Assert.Equal("Bio", coach.Coach?.Bio);
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Fact]
    public async Task UpdateManagedUserProfileAsync_ExplicitNullClearsFieldsAndOmittedFieldsStayUnchanged()
    {
        var member = CreateUser(RoleNames.Member);
        member.Email = "member@example.com";
        member.PhoneNumber = "0900000000";
        member.Address = "Old address";
        member.AvatarUrl = "https://example.com/avatar.png";
        member.TrainingGoal = "Old goal";
        member.TrainingLevel = "Intermediate";
        var repository = new FakeUserRepository(member);
        var manager = CreateUser(RoleNames.CenterManager);
        var service = CreateService(repository, manager.Id, RoleNames.CenterManager);

        await service.UpdateManagedUserProfileAsync(member.Id, JsonSerializer.Deserialize<UpdateMyProfileRequest>("""
            {"fullName":"Test User","email":"member@example.com","phoneNumber":null,"address":null,"trainingGoal":null}
            """, JsonSerializerOptions.Web)!);

        Assert.Null(member.PhoneNumber);
        Assert.Null(member.Address);
        Assert.Null(member.TrainingGoal);
        Assert.Equal("https://example.com/avatar.png", member.AvatarUrl);
        Assert.Equal("Intermediate", member.TrainingLevel);
    }

    [Fact]
    public async Task UpdateManagedUserProfileAsync_RejectsNonManager()
    {
        var user = CreateUser(RoleNames.Member);
        var repository = new FakeUserRepository(user);
        var service = CreateService(repository, Guid.NewGuid(), RoleNames.Receptionist);

        await Assert.ThrowsAsync<ForbiddenException>(() => service.UpdateManagedUserProfileAsync(
            user.Id, new UpdateMyProfileRequest("Name", "user@example.com", null, null, null, null,
                null, null, null, null, null, null, null, null)));

        Assert.Equal("Test User", user.FullName);
        Assert.Equal(0, repository.SaveChangesCount);
    }

    [Fact]
    public async Task DeactivateUserAsync_ManagerSoftDeletesWithoutRemovingUser()
    {
        var user = CreateUser(RoleNames.Coach);
        user.Coach = new Coach { UserId = user.Id, Status = true };
        var repository = new FakeUserRepository(user);
        var service = CreateService(repository, Guid.NewGuid(), RoleNames.CenterManager);

        await service.DeactivateUserAsync(user.Id);

        Assert.False(user.Status);
        Assert.False(user.Coach.Status);
        Assert.Same(user, await repository.GetByIdAsync(user.Id));
        Assert.Equal(1, repository.SaveChangesCount);
    }

    [Fact]
    public async Task DeactivateUserAsync_ManagerCannotDeactivateSelf()
    {
        var manager = CreateUser(RoleNames.CenterManager);
        var repository = new FakeUserRepository(manager);
        var service = CreateService(repository, manager.Id, RoleNames.CenterManager);

        await Assert.ThrowsAsync<ConflictException>(() => service.DeactivateUserAsync(manager.Id));

        Assert.True(manager.Status);
        Assert.Equal(0, repository.SaveChangesCount);
    }

    [Fact]
    public async Task UpdateRoleAsync_ManagerCannotDemoteSelf()
    {
        var manager = CreateUser(RoleNames.CenterManager);
        var repository = new FakeUserRepository(manager);
        repository.Roles[RoleNames.Member] = new Role { Name = RoleNames.Member };
        var service = CreateService(repository, manager.Id, RoleNames.CenterManager);

        await Assert.ThrowsAsync<ConflictException>(() => service.UpdateRoleAsync(
            manager.Id, new UpdateUserRoleRequest(RoleNames.Member)));

        Assert.Equal(RoleNames.CenterManager, manager.Role?.Name);
        Assert.Equal(0, repository.SaveChangesCount);
    }

    [Fact]
    public async Task UpdateStatusAsync_ManagerCannotDeactivateSelf()
    {
        var manager = CreateUser(RoleNames.CenterManager);
        var repository = new FakeUserRepository(manager);
        var service = CreateService(repository, manager.Id, RoleNames.CenterManager);

        await Assert.ThrowsAsync<ConflictException>(() => service.UpdateStatusAsync(
            manager.Id, new UpdateUserStatusRequest(false)));

        Assert.True(manager.Status);
        Assert.Equal(0, repository.SaveChangesCount);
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
        public List<User> CreatedUsers { get; } = [];
        public bool EmailInUse { get; set; }
        public bool PhoneInUse { get; set; }
        public string? LastEmailChecked { get; private set; }
        public Dictionary<string, Role> Roles { get; } = new(StringComparer.Ordinal);

        public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
            Task.FromResult<User?>(id == user.Id ? user : null);

        public Task<IReadOnlyList<User>> GetDirectoryAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<User>>([user]);

        public Task<bool> EmailInUseAsync(string email, Guid exceptUserId, CancellationToken cancellationToken = default)
        {
            LastEmailChecked = email;
            return Task.FromResult(EmailInUse);
        }

        public Task<bool> PhoneInUseAsync(string phoneNumber, Guid exceptUserId, CancellationToken cancellationToken = default) =>
            Task.FromResult(PhoneInUse);

        public Task<Role?> GetRoleByNameAsync(string roleName, CancellationToken cancellationToken = default) =>
            Task.FromResult(Roles.GetValueOrDefault(roleName));

        public Task AddAsync(User createdUser, CancellationToken cancellationToken = default)
        {
            CreatedUsers.Add(createdUser);
            return Task.CompletedTask;
        }

        public Task SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            SaveChangesCount++;
            return Task.CompletedTask;
        }
    }
}
