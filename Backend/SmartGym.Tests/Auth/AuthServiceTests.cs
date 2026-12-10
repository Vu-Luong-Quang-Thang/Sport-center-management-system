using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Auth;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Authentication;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Auth;

public sealed class AuthServiceTests
{
    private const string ValidTestJwtKey = "UnitTestOnly_JwtSigningKey_AtLeast32BytesLong!";

    [Theory]
    [InlineData("manager@sportcenter.vn", RoleNames.CenterManager)]
    [InlineData("receptionist@sportcenter.vn", RoleNames.Receptionist)]
    [InlineData("coach.minh@sportcenter.vn", RoleNames.Coach)]
    [InlineData("member.an@sportcenter.vn", RoleNames.Member)]
    [InlineData("member.binh@sportcenter.vn", RoleNames.Member)]
    public async Task LoginAsync_AuthenticatesAllFiveDemoAccounts_AndIssuesValidRoleToken(
        string email,
        string expectedRole)
    {
        await using var dbContext = await CreateSeededDbContextAsync();
        var (authService, tokenService) = CreateAuthServices(dbContext, new StubCurrentUserService());

        var response = await authService.LoginAsync(new LoginRequest(email, "Password@123"));

        Assert.Equal(expectedRole, response.User.Role);
        Assert.Equal(expectedRole, response.Role);
        Assert.Equal(email, response.User.Email);

        var principal = tokenService.ValidateToken(response.AccessToken);
        Assert.NotNull(principal);
        Assert.True(principal.IsInRole(expectedRole));
    }

    [Fact]
    public async Task RegisterAsync_CreatesMemberAccount_AndRejectsDuplicateEmailOrPhone()
    {
        await using var dbContext = await CreateSeededDbContextAsync();
        var (authService, _) = CreateAuthServices(dbContext, new StubCurrentUserService());

        var created = await authService.RegisterAsync(new RegisterRequest(
            FullName: "Nguyen Van Moi",
            Email: "  NEW.MEMBER@SportCenter.vn ",
            Password: "Password@123",
            PhoneNumber: "0912345678"));

        Assert.Equal("new.member@sportcenter.vn", created.User.Email);
        Assert.Equal(RoleNames.Member, created.User.Role);
        Assert.NotNull(created.User.MemberCode);
        Assert.StartsWith("MB-", created.User.MemberCode, StringComparison.Ordinal);

        await Assert.ThrowsAsync<ConflictException>(() =>
            authService.RegisterAsync(new RegisterRequest(
                FullName: "Duplicate Email",
                Email: "new.member@sportcenter.vn",
                Password: "Password@123",
                PhoneNumber: "0987654321")));

        await Assert.ThrowsAsync<ConflictException>(() =>
            authService.RegisterAsync(new RegisterRequest(
                FullName: "Duplicate Phone",
                Email: "another.member@sportcenter.vn",
                Password: "Password@123",
                PhoneNumber: "0912345678")));
    }

    [Fact]
    public async Task RegisterAsync_BlocksStaffRoleEscalation_UnlessCallerIsCenterManager()
    {
        await using var dbContext = await CreateSeededDbContextAsync();

        var (anonymousAuth, _) = CreateAuthServices(dbContext, new StubCurrentUserService());
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            anonymousAuth.RegisterAsync(new RegisterRequest(
                FullName: "Unauthorized Coach",
                Email: "unauth.coach@sportcenter.vn",
                Password: "Password@123",
                RoleName: RoleNames.Coach)));

        var managerContext = new StubCurrentUserService
        {
            IsAuthenticated = true,
            UserId = Guid.NewGuid(),
            Email = "manager@sportcenter.vn",
            Role = RoleNames.CenterManager
        };
        var (managerAuth, _) = CreateAuthServices(dbContext, managerContext);

        var staffCreated = await managerAuth.RegisterAsync(new RegisterRequest(
            FullName: "Receptionist Lan",
            Email: "receptionist.lan@sportcenter.vn",
            Password: "Password@123",
            RoleName: RoleNames.Receptionist));

        Assert.Equal(RoleNames.Receptionist, staffCreated.User.Role);
        Assert.Null(staffCreated.User.MemberCode);
    }

    [Fact]
    public async Task RegisterAsync_WhenCenterManagerCreatesCoach_CreatesCoachProfileAndEmbedsCoachIdClaim()
    {
        await using var dbContext = await CreateSeededDbContextAsync();
        var (managerAuth, tokenService) = CreateAuthServices(dbContext, new StubCurrentUserService
        {
            UserId = Guid.NewGuid(),
            Email = "manager@sportcenter.vn",
            Role = RoleNames.CenterManager,
            IsAuthenticated = true
        });

        var created = await managerAuth.RegisterAsync(new RegisterRequest(
            FullName: "Coach Hoa",
            Email: "coach.hoa@sportcenter.vn",
            Password: "Password@123",
            RoleName: RoleNames.Coach));

        Assert.Equal(RoleNames.Coach, created.User.Role);
        Assert.Null(created.User.MemberCode);

        var coach = await dbContext.Coaches.SingleOrDefaultAsync(c => c.UserId == created.User.Id);
        Assert.NotNull(coach);
        Assert.NotEqual(Guid.Empty, coach!.Id);
        Assert.Equal(0, coach.ExperienceYears);
        Assert.Equal(0m, coach.Rating);
        Assert.True(coach.Status);

        var coachProfile = await dbContext.CoachProfiles.SingleOrDefaultAsync(p => p.UserId == created.User.Id);
        Assert.NotNull(coachProfile);
        Assert.Equal(0, coachProfile!.ExperienceYears);

        var registerPrincipal = tokenService.ValidateToken(created.AccessToken);
        Assert.Equal(coach.Id.ToString(), registerPrincipal?.FindFirst("coach_id")?.Value);

        var loginResult = await managerAuth.LoginAsync(new LoginRequest("coach.hoa@sportcenter.vn", "Password@123"));
        var loginPrincipal = tokenService.ValidateToken(loginResult.AccessToken);
        Assert.Equal(coach.Id.ToString(), loginPrincipal?.FindFirst("coach_id")?.Value);
    }

    [Fact]
    public async Task LoginAsync_RejectsWrongPasswordAndInactiveAccount()
    {
        await using var dbContext = await CreateSeededDbContextAsync();
        var (authService, _) = CreateAuthServices(dbContext, new StubCurrentUserService());

        await Assert.ThrowsAsync<UnauthorizedAppException>(() =>
            authService.LoginAsync(new LoginRequest("member.an@sportcenter.vn", "WrongPass@999")));

        var inactiveUser = await dbContext.Users.SingleAsync(u => u.Email == "member.binh@sportcenter.vn");
        inactiveUser.Status = false;
        await dbContext.SaveChangesAsync();

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            authService.LoginAsync(new LoginRequest("member.binh@sportcenter.vn", "Password@123")));
    }

    [Fact]
    public async Task LoginWithGoogleAsync_UsesVerifiedExistingAccountAndIssuesLocalJwt()
    {
        await using var dbContext = await CreateSeededDbContextAsync();
        var identity = new GoogleIdentity("google-subject-123", "MEMBER.AN@sportcenter.vn", true);
        var validator = new StubGoogleIdTokenValidator(identity);
        var (authService, tokenService) = CreateAuthServices(dbContext, new StubCurrentUserService(), validator);

        var response = await authService.LoginWithGoogleAsync(new GoogleLoginRequest("valid-google-id-token"));

        Assert.Equal("member.an@sportcenter.vn", response.User.Email);
        Assert.Equal(RoleNames.Member, response.User.Role);
        Assert.Equal(response.User.Id.ToString(), tokenService.ValidateToken(response.AccessToken)?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value);
        Assert.Equal(1, validator.CallCount);
        Assert.Equal("valid-google-id-token", validator.LastCredential);
    }

    [Fact]
    public async Task LoginWithGoogleAsync_RejectsUnverifiedOrInvalidIdentity()
    {
        await using var dbContext = await CreateSeededDbContextAsync();
        var (authService, _) = CreateAuthServices(
            dbContext,
            new StubCurrentUserService(),
            new StubGoogleIdTokenValidator(new GoogleIdentity("subject", "member.an@sportcenter.vn", false)));

        await Assert.ThrowsAsync<UnauthorizedAppException>(() =>
            authService.LoginWithGoogleAsync(new GoogleLoginRequest("unverified-token")));

        var invalidTokenService = CreateAuthServices(
            dbContext,
            new StubCurrentUserService(),
            new StubGoogleIdTokenValidator(null)).AuthService;
        await Assert.ThrowsAsync<UnauthorizedAppException>(() =>
            invalidTokenService.LoginWithGoogleAsync(new GoogleLoginRequest("invalid-token")));
    }

    [Fact]
    public async Task LoginWithGoogleAsync_RejectsUnknownAndDisabledAccountsWithoutProvisioning()
    {
        await using var dbContext = await CreateSeededDbContextAsync();
        var (authService, _) = CreateAuthServices(
            dbContext,
            new StubCurrentUserService(),
            new StubGoogleIdTokenValidator(new GoogleIdentity("new-subject", "new.person@example.com", true)));

        await Assert.ThrowsAsync<UnauthorizedAppException>(() =>
            authService.LoginWithGoogleAsync(new GoogleLoginRequest("valid-google-id-token")));
        Assert.False(await dbContext.Users.AnyAsync(user => user.Email == "new.person@example.com"));

        var inactiveUser = await dbContext.Users.SingleAsync(user => user.Email == "member.binh@sportcenter.vn");
        inactiveUser.Status = false;
        await dbContext.SaveChangesAsync();
        var inactiveAuth = CreateAuthServices(
            dbContext,
            new StubCurrentUserService(),
            new StubGoogleIdTokenValidator(new GoogleIdentity("inactive-subject", "member.binh@sportcenter.vn", true))).AuthService;

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            inactiveAuth.LoginWithGoogleAsync(new GoogleLoginRequest("valid-google-id-token")));
    }

    [Fact]
    public async Task LoginWithGoogleAsync_RequiresClientIdConfiguration()
    {
        await using var dbContext = await CreateSeededDbContextAsync();
        var (authService, _) = CreateAuthServices(dbContext, new StubCurrentUserService());

        await Assert.ThrowsAsync<GoogleSignInNotConfiguredException>(() =>
            authService.LoginWithGoogleAsync(new GoogleLoginRequest("valid-google-id-token")));
    }

    [Fact]
    public async Task RegisterWithGoogleAsync_CreatesPasswordlessMemberAndIssuesLocalJwt()
    {
        await using var dbContext = await CreateSeededDbContextAsync();
        var validator = new StubGoogleIdTokenValidator(
            new GoogleIdentity("google-new-subject", " NEW.MEMBER@example.com ", true, "New Member"));
        var (authService, tokenService) = CreateAuthServices(dbContext, new StubCurrentUserService(), validator);

        var response = await authService.RegisterWithGoogleAsync(new GoogleRegisterRequest("valid-google-id-token"));
        var user = await dbContext.Users.SingleAsync(candidate => candidate.Email == "new.member@example.com");

        Assert.Equal(RoleNames.Member, response.User.Role);
        Assert.StartsWith("MB-", response.User.MemberCode, StringComparison.Ordinal);
        Assert.Null(user.PasswordHash);
        Assert.Equal("New Member", user.FullName);
        Assert.Equal(response.User.Id.ToString(), tokenService.ValidateToken(response.AccessToken)?.FindFirst(
            System.Security.Claims.ClaimTypes.NameIdentifier)?.Value);
        Assert.Equal(1, validator.CallCount);
    }

    [Fact]
    public async Task RegisterWithGoogleAsync_RejectsExistingEmailAndDoesNotModifyAccount()
    {
        await using var dbContext = await CreateSeededDbContextAsync();
        var originalCount = await dbContext.Users.CountAsync();
        var (authService, _) = CreateAuthServices(
            dbContext,
            new StubCurrentUserService(),
            new StubGoogleIdTokenValidator(new GoogleIdentity(
                "google-existing-subject", "MEMBER.AN@sportcenter.vn", true, "Member An")));

        await Assert.ThrowsAsync<ConflictException>(() =>
            authService.RegisterWithGoogleAsync(new GoogleRegisterRequest("valid-google-id-token")));

        Assert.Equal(originalCount, await dbContext.Users.CountAsync());
        var existing = await dbContext.Users.SingleAsync(user => user.Email == "member.an@sportcenter.vn");
        Assert.NotNull(existing.PasswordHash);
    }

    [Fact]
    public async Task RegisterWithGoogleAsync_RejectsUnverifiedIdentityAndMissingClientId()
    {
        await using var dbContext = await CreateSeededDbContextAsync();
        var unverifiedAuth = CreateAuthServices(
            dbContext,
            new StubCurrentUserService(),
            new StubGoogleIdTokenValidator(new GoogleIdentity("subject", "new@example.com", false))).AuthService;
        await Assert.ThrowsAsync<UnauthorizedAppException>(() =>
            unverifiedAuth.RegisterWithGoogleAsync(new GoogleRegisterRequest("unverified-token")));

        var unconfiguredAuth = CreateAuthServices(dbContext, new StubCurrentUserService()).AuthService;
        await Assert.ThrowsAsync<GoogleSignInNotConfiguredException>(() =>
            unconfiguredAuth.RegisterWithGoogleAsync(new GoogleRegisterRequest("valid-google-id-token")));
        Assert.False(await dbContext.Users.AnyAsync(user => user.Email == "new@example.com"));
    }

    private static (IAuthService AuthService, ITokenService TokenService) CreateAuthServices(
        SmartGymDbContext dbContext,
        ICurrentUserService currentUserService,
        IGoogleIdTokenValidator? googleIdTokenValidator = null)
    {
        var hasher = new PasswordHasher();
        var tokenService = new TokenService(Options.Create(new JwtOptions
        {
            Issuer = "SmartGym.Api",
            Audience = "SmartGym.Client",
            Secret = ValidTestJwtKey,
            ExpiresInMinutes = 60
        }));
        var repository = new AuthUserRepository(dbContext);
        var authService = new AuthService(
            repository,
            hasher,
            tokenService,
            currentUserService,
            googleIdTokenValidator ?? new StubGoogleIdTokenValidator(null, isConfigured: false));
        return (authService, tokenService);
    }

    private static async Task<SmartGymDbContext> CreateSeededDbContextAsync()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"auth-service-tests-{Guid.NewGuid()}")
            .Options;

        var dbContext = new SmartGymDbContext(options);
        var passwordHasher = new PasswordHasher();
        var demoHash = passwordHasher.Hash("Password@123");

        var roles = new Dictionary<string, Role>
        {
            [RoleNames.CenterManager] = new() { Id = Guid.NewGuid(), Name = RoleNames.CenterManager },
            [RoleNames.Receptionist] = new() { Id = Guid.NewGuid(), Name = RoleNames.Receptionist },
            [RoleNames.Coach] = new() { Id = Guid.NewGuid(), Name = RoleNames.Coach },
            [RoleNames.Member] = new() { Id = Guid.NewGuid(), Name = RoleNames.Member }
        };

        dbContext.Roles.AddRange(roles.Values);
        dbContext.Users.AddRange(
            new User
            {
                Id = Guid.NewGuid(),
                RoleId = roles[RoleNames.CenterManager].Id,
                FullName = "Center Manager Demo",
                Email = "manager@sportcenter.vn",
                PasswordHash = demoHash,
                Status = true
            },
            new User
            {
                Id = Guid.NewGuid(),
                RoleId = roles[RoleNames.Receptionist].Id,
                FullName = "Receptionist Demo",
                Email = "receptionist@sportcenter.vn",
                PasswordHash = demoHash,
                Status = true
            },
            new User
            {
                Id = Guid.NewGuid(),
                RoleId = roles[RoleNames.Coach].Id,
                FullName = "Coach Minh",
                Email = "coach.minh@sportcenter.vn",
                PasswordHash = demoHash,
                Status = true
            },
            new User
            {
                Id = Guid.NewGuid(),
                RoleId = roles[RoleNames.Member].Id,
                FullName = "Member An",
                Email = "member.an@sportcenter.vn",
                MemberCode = "MB-DEMO0001",
                PasswordHash = demoHash,
                Status = true
            },
            new User
            {
                Id = Guid.NewGuid(),
                RoleId = roles[RoleNames.Member].Id,
                FullName = "Member Binh",
                Email = "member.binh@sportcenter.vn",
                MemberCode = "MB-DEMO0002",
                PasswordHash = demoHash,
                Status = true
            });

        await dbContext.SaveChangesAsync();
        return dbContext;
    }

    private sealed class StubCurrentUserService : ICurrentUserService
    {
        public Guid? UserId { get; init; }
        public string? Email { get; init; }
        public string? Role { get; init; }
        public bool IsAuthenticated { get; init; }
    }

    private sealed class StubGoogleIdTokenValidator(GoogleIdentity? identity, bool isConfigured = true) : IGoogleIdTokenValidator
    {
        public bool IsConfigured { get; } = isConfigured;
        public int CallCount { get; private set; }
        public string? LastCredential { get; private set; }

        public Task<GoogleIdentity?> ValidateAsync(string credential, CancellationToken cancellationToken = default)
        {
            CallCount++;
            LastCredential = credential;
            return Task.FromResult(identity);
        }
    }
}
