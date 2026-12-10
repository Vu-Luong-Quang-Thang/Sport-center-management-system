using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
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
using SmartGym.Application.Auth;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Authentication;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Auth;

public sealed class AuthEndpointsIntegrationTests
{
    private const string ValidTestJwtKey = "IntegrationTestOnly_JwtSigningKey_32BytesPlus!";

    [Fact]
    public async Task Register_Login_And_GetMe_EndToEndPipelineSucceeds()
    {
        await using var app = await CreateTestApplicationAsync();
        using var client = new HttpClient
        {
            BaseAddress = new Uri(app.Urls.Single())
        };

        // 1. Unauthenticated /api/auth/me must return 401 Unauthorized
        var unauthMe = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthMe.StatusCode);

        // 2. Public registration creates a member account and returns 201 Created
        var registerResponse = await client.PostAsJsonAsync(
            "/api/auth/register",
            new RegisterRequest(
                FullName: "Tran Thi Hoa",
                Email: "hoa.member@sportcenter.vn",
                Password: "Password@123",
                PhoneNumber: "0909123456"));

        Assert.Equal(HttpStatusCode.Created, registerResponse.StatusCode);

        var registered = await registerResponse.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(registered);
        Assert.False(string.IsNullOrWhiteSpace(registered.AccessToken));
        Assert.Equal(registered.AccessToken, registered.Token);
        Assert.Equal(RoleNames.Member, registered.User.Role);
        Assert.StartsWith("MB-", registered.User.MemberCode, StringComparison.Ordinal);

        // 3. Duplicate email registration returns 409 Conflict
        var duplicateResponse = await client.PostAsJsonAsync(
            "/api/auth/register",
            new RegisterRequest(
                FullName: "Tran Thi Hoa Copy",
                Email: "hoa.member@sportcenter.vn",
                Password: "Password@123"));

        Assert.Equal(HttpStatusCode.Conflict, duplicateResponse.StatusCode);

        // 4. Login with wrong password returns 401 Unauthorized
        var badLogin = await client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest("hoa.member@sportcenter.vn", "WrongPassword!"));

        Assert.Equal(HttpStatusCode.Unauthorized, badLogin.StatusCode);

        // 5. Login with valid credentials returns 200 OK + JWT token
        var loginResponse = await client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest("hoa.member@sportcenter.vn", "Password@123"));

        Assert.Equal(HttpStatusCode.OK, loginResponse.StatusCode);
        var loggedIn = await loginResponse.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(loggedIn);

        // 6. Calling GET /api/auth/me with Bearer token returns 200 OK + current user summary
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", loggedIn.AccessToken);

        var meResponse = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.OK, meResponse.StatusCode);

        var me = await meResponse.Content.ReadFromJsonAsync<AuthUserSummary>();
        Assert.NotNull(me);
        Assert.Equal(registered.User.Id, me.Id);
        Assert.Equal("hoa.member@sportcenter.vn", me.Email);
        Assert.Equal(RoleNames.Member, me.Role);
    }

    [Fact]
    public async Task GoogleLogin_ReturnsServiceUnavailableWhenClientIdIsNotConfigured()
    {
        await using var app = await CreateTestApplicationAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        var response = await client.PostAsJsonAsync("/api/auth/google", new GoogleLoginRequest("test-credential"));

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
    }

    [Fact]
    public async Task GoogleRegister_ReturnsServiceUnavailableWhenClientIdIsNotConfigured()
    {
        await using var app = await CreateTestApplicationAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        var response = await client.PostAsJsonAsync(
            "/api/auth/google/register",
            new GoogleRegisterRequest("test-credential"));

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
    }

    [Fact]
    public async Task GoogleRegister_CreatesMemberAndReturnsCreatedResponse()
    {
        var identity = new GoogleIdentity("google-subject", "google.member@example.com", true, "Google Member");
        await using var app = await CreateTestApplicationAsync(identity, googleConfigured: true);
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        var response = await client.PostAsJsonAsync(
            "/api/auth/google/register",
            new GoogleRegisterRequest("valid-google-credential"));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var registered = await response.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(registered);
        Assert.Equal("google.member@example.com", registered.User.Email);
        Assert.Equal(RoleNames.Member, registered.User.Role);
        Assert.StartsWith("MB-", registered.User.MemberCode, StringComparison.Ordinal);
    }

    private static async Task<WebApplication> CreateTestApplicationAsync(
        GoogleIdentity? googleIdentity = null,
        bool googleConfigured = false)
    {
        var dbName = $"auth-http-tests-{Guid.NewGuid()}";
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
        builder.Services.AddSingleton<IPasswordHasher, PasswordHasher>();
        builder.Services.AddSingleton<ITokenService, TokenService>();
        builder.Services.AddSingleton<IGoogleIdTokenValidator>(
            new StubGoogleIdTokenValidator(googleIdentity, googleConfigured));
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
            dbContext.Roles.Add(new Role
            {
                Id = Guid.NewGuid(),
                Name = roleName
            });
        }

        await dbContext.SaveChangesAsync();
        return app;
    }

    private sealed class StubGoogleIdTokenValidator(GoogleIdentity? identity, bool isConfigured) : IGoogleIdTokenValidator
    {
        public bool IsConfigured => isConfigured;

        public Task<GoogleIdentity?> ValidateAsync(string credential, CancellationToken cancellationToken = default) =>
            Task.FromResult(identity);
    }
}
