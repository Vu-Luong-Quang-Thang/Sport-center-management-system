using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SmartGym.Api.Common;
using SmartGym.Api.Extensions;
using SmartGym.Application;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Abstractions.Email;
using SmartGym.Application.Auth;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Authentication;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Auth;

public sealed partial class AccountRecoveryTests
{
    private const string ValidTestJwtKey = "RecoveryTestOnly_JwtSigningKey_AtLeast32Bytes!";

    [Fact]
    public async Task HashedOneTimeTokenStore_EnforcesExpiry_SingleUse_ReissueInvalidation_AndLockout()
    {
        var clock = new FakeTimeProvider(new DateTimeOffset(2026, 12, 5, 4, 0, 0, TimeSpan.Zero));
        var store = new HashedOneTimeTokenStore(clock);

        var first = await store.IssueTokenAsync(
            OneTimeTokenPurpose.PasswordReset,
            "member01@smartgym.com",
            TimeSpan.FromMinutes(15));

        Assert.Equal(6, first.RawToken.Length);
        Assert.True(await store.ValidateTokenAsync(
            OneTimeTokenPurpose.PasswordReset,
            "member01@smartgym.com",
            first.RawToken));

        // Re-issuing invalidates the earlier OTP immediately
        var second = await store.IssueTokenAsync(
            OneTimeTokenPurpose.PasswordReset,
            "member01@smartgym.com",
            TimeSpan.FromMinutes(15));

        if (!string.Equals(first.RawToken, second.RawToken, StringComparison.Ordinal))
        {
            Assert.False(await store.ValidateTokenAsync(
                OneTimeTokenPurpose.PasswordReset,
                "member01@smartgym.com",
                first.RawToken));
        }

        // Consuming succeeds once and rejects replay
        Assert.True(await store.TryConsumeTokenAsync(
            OneTimeTokenPurpose.PasswordReset,
            "member01@smartgym.com",
            second.RawToken));
        Assert.False(await store.TryConsumeTokenAsync(
            OneTimeTokenPurpose.PasswordReset,
            "member01@smartgym.com",
            second.RawToken));

        // Expiration after 15 minutes
        var expiring = await store.IssueTokenAsync(
            OneTimeTokenPurpose.PasswordReset,
            "member01@smartgym.com",
            TimeSpan.FromMinutes(15));
        clock.Advance(TimeSpan.FromMinutes(16));

        Assert.False(await store.ValidateTokenAsync(
            OneTimeTokenPurpose.PasswordReset,
            "member01@smartgym.com",
            expiring.RawToken));

        // Brute-force lockout after 5 wrong guesses
        var protectedOtp = await store.IssueTokenAsync(
            OneTimeTokenPurpose.EmailVerification,
            "member02@smartgym.com",
            TimeSpan.FromHours(24));

        for (var i = 0; i < HashedOneTimeTokenStore.MaxFailedAttempts; i++)
        {
            Assert.False(await store.ValidateTokenAsync(
                OneTimeTokenPurpose.EmailVerification,
                "member02@smartgym.com",
                "000000"));
        }

        Assert.False(await store.ValidateTokenAsync(
            OneTimeTokenPurpose.EmailVerification,
            "member02@smartgym.com",
            protectedOtp.RawToken));
    }

    [Fact]
    public async Task ChangePassword_ForgotResetPassword_And_EmailVerification_HttpPipelineSucceeds()
    {
        var emailSink = new CapturingEmailService();
        await using var app = await CreateTestApplicationAsync(emailSink);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        // Register a member
        var regRes = await client.PostAsJsonAsync(
            "/api/auth/register",
            new RegisterRequest("Le Van Khoi", "khoi@smartgym.com", "OldPass@123"));
        Assert.Equal(HttpStatusCode.Created, regRes.StatusCode);
        var auth = await regRes.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(auth);

        // 1. Change password without token -> 401
        var unauthChange = await client.PostAsJsonAsync(
            "/api/auth/change-password",
            new ChangePasswordRequest("OldPass@123", "NewPass@456"));
        Assert.Equal(HttpStatusCode.Unauthorized, unauthChange.StatusCode);

        // 2. Change password with wrong current password -> 401
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", auth.AccessToken);

        var wrongCurrent = await client.PostAsJsonAsync(
            "/api/auth/change-password",
            new ChangePasswordRequest("WrongOldPass!", "NewPass@456"));
        Assert.Equal(HttpStatusCode.Unauthorized, wrongCurrent.StatusCode);

        // 3. Valid change password -> 200 OK
        var changed = await client.PostAsJsonAsync(
            "/api/auth/change-password",
            new ChangePasswordRequest("OldPass@123", "NewPass@456"));
        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);

        // Clear auth header to test anonymous password reset & anti-takeover rules
        client.DefaultRequestHeaders.Authorization = null;

        // 4. Attempting reset-password WITHOUT OTP must be blocked (400 Bad Request)
        var missingOtpReset = await client.PostAsJsonAsync(
            "/api/auth/reset-password",
            new ResetPasswordRequest("khoi@smartgym.com", "", "HackedPass@999"));
        Assert.Equal(HttpStatusCode.BadRequest, missingOtpReset.StatusCode);

        // 5. Forgot password dispatches OTP via email service
        var forgotRes = await client.PostAsJsonAsync(
            "/api/auth/forgot-password",
            new ForgotPasswordRequest("khoi@smartgym.com"));
        Assert.Equal(HttpStatusCode.OK, forgotRes.StatusCode);

        var resetOtp = emailSink.ExtractLatestOtp("khoi@smartgym.com");
        Assert.NotNull(resetOtp);

        var verifyRes = await client.PostAsJsonAsync(
            "/api/auth/verify-reset-token",
            new VerifyOtpTokenRequest("khoi@smartgym.com", resetOtp));
        Assert.Equal(HttpStatusCode.OK, verifyRes.StatusCode);

        var resetRes = await client.PostAsJsonAsync(
            "/api/auth/reset-password",
            new ResetPasswordRequest("khoi@smartgym.com", resetOtp, "RecoveredPass@789"));
        Assert.Equal(HttpStatusCode.OK, resetRes.StatusCode);

        // Replaying consumed OTP must fail (400 Bad Request)
        var replayRes = await client.PostAsJsonAsync(
            "/api/auth/reset-password",
            new ResetPasswordRequest("khoi@smartgym.com", resetOtp, "AnotherPass@000"));
        Assert.Equal(HttpStatusCode.BadRequest, replayRes.StatusCode);

        // Login with recovered password succeeds
        var loginAfterReset = await client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest("khoi@smartgym.com", "RecoveredPass@789"));
        Assert.Equal(HttpStatusCode.OK, loginAfterReset.StatusCode);

        // 6. Email verification OTP flow
        var reqVerifyEmail = await client.PostAsJsonAsync(
            "/api/auth/request-email-verification",
            new RequestEmailVerificationRequest("khoi@smartgym.com"));
        Assert.Equal(HttpStatusCode.OK, reqVerifyEmail.StatusCode);

        var emailOtp = emailSink.ExtractLatestOtp("khoi@smartgym.com");
        Assert.NotNull(emailOtp);

        var confirmEmail = await client.PostAsJsonAsync(
            "/api/auth/verify-email",
            new VerifyEmailRequest("khoi@smartgym.com", emailOtp));
        Assert.Equal(HttpStatusCode.OK, confirmEmail.StatusCode);
    }

    [Fact]
    public async Task PasswordReset_AllowsPasswordlessFrontDeskMemberToSetInitialPassword()
    {
        var emailSink = new CapturingEmailService();
        await using var app = await CreateTestApplicationAsync(emailSink);
        using var scope = app.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<SmartGymDbContext>();
        var memberRole = await dbContext.Roles.SingleAsync(role => role.Name == RoleNames.Member);
        var email = "frontdesk-passwordless@smartgym.com";
        dbContext.Users.Add(new User
        {
            RoleId = memberRole.Id,
            Role = memberRole,
            FullName = "Front Desk Member",
            Email = email,
            PhoneNumber = "0901234567",
            PasswordHash = null,
            MemberCode = "MEM-PASSWORDLESS",
            Status = true,
            CreatedAt = DateTime.UtcNow
        });
        await dbContext.SaveChangesAsync();

        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        var forgot = await client.PostAsJsonAsync("/api/auth/forgot-password", new ForgotPasswordRequest(email));
        Assert.Equal(HttpStatusCode.OK, forgot.StatusCode);

        var otp = emailSink.ExtractLatestOtp(email);
        Assert.NotNull(otp);
        var reset = await client.PostAsJsonAsync(
            "/api/auth/reset-password",
            new ResetPasswordRequest(email, otp, "FirstPassword@123"));
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);

        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest(email, "FirstPassword@123"));
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
    }

    private static async Task<WebApplication> CreateTestApplicationAsync(IEmailService emailService)
    {
        var dbName = $"recovery-http-tests-{Guid.NewGuid()}";
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Logging.ClearProviders();

        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Issuer"] = "SmartGym.Api",
            ["Jwt:Audience"] = "SmartGym.Client",
            ["Jwt:Secret"] = ValidTestJwtKey,
            ["Jwt:ExpiresInMinutes"] = "60"
        });

        builder.Services.AddProblemDetails();
        builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
        builder.Services.AddHttpContextAccessor();
        builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
        builder.Services.AddSmartGymAuthentication(builder.Configuration);
        builder.Services.AddAuthorization();
        builder.Services.AddApplication();

        builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.SectionName));
        builder.Services.AddSingleton(TimeProvider.System);
        builder.Services.AddSingleton<IPasswordHasher, PasswordHasher>();
        builder.Services.AddSingleton<ITokenService, TokenService>();
        builder.Services.AddSingleton<IGoogleIdTokenValidator>(new StubGoogleIdTokenValidator());
        builder.Services.AddSingleton<IOneTimeTokenStore, HashedOneTimeTokenStore>();
        builder.Services.AddSingleton(emailService);
        builder.Services.AddDbContext<SmartGymDbContext>(options =>
            options.UseInMemoryDatabase(dbName));
        builder.Services.AddScoped<IAuthUserRepository, AuthUserRepository>();

        var app = builder.Build();
        app.UseExceptionHandler();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapSmartGymEndpoints();

        await app.StartAsync();

        using var scope = app.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<SmartGymDbContext>();
        foreach (var roleName in RoleNames.All)
        {
            dbContext.Roles.Add(new Role { Id = Guid.NewGuid(), Name = roleName });
        }

        await dbContext.SaveChangesAsync();
        return app;
    }

    private sealed class FakeTimeProvider(DateTimeOffset initialUtc) : TimeProvider
    {
        private DateTimeOffset _utcNow = initialUtc;

        public override DateTimeOffset GetUtcNow() => _utcNow;

        public void Advance(TimeSpan delta) => _utcNow = _utcNow.Add(delta);
    }

    private sealed class StubGoogleIdTokenValidator : IGoogleIdTokenValidator
    {
        public bool IsConfigured => false;

        public Task<GoogleIdentity?> ValidateAsync(string credential, CancellationToken cancellationToken = default) =>
            Task.FromResult<GoogleIdentity?>(null);
    }

    private sealed partial class CapturingEmailService : IEmailService
    {
        private readonly List<(string To, string Subject, string Body)> _messages = [];

        public Task SendAsync(
            string toEmail,
            string subject,
            string htmlBody,
            CancellationToken cancellationToken = default)
        {
            _messages.Add((toEmail, subject, htmlBody));
            return Task.CompletedTask;
        }

        public string? ExtractLatestOtp(string toEmail)
        {
            var latest = _messages.LastOrDefault(m =>
                string.Equals(m.To, toEmail, StringComparison.OrdinalIgnoreCase));

            if (string.IsNullOrEmpty(latest.Body))
            {
                return null;
            }

            var match = OtpRegex().Match(latest.Body);
            return match.Success ? match.Groups[1].Value : null;
        }

        [GeneratedRegex(@"\b([0-9]{6})\b")]
        private static partial Regex OtpRegex();
    }
}
