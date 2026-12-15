using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SmartGym.Api.Common;
using SmartGym.Api.Endpoints.Memberships;
using SmartGym.Api.Extensions;
using SmartGym.Api.Filters;
using SmartGym.Api.Security;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Memberships;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Domain.Enums;
using SmartGym.Infrastructure.Authentication;

namespace SmartGym.Tests.Auth;

public sealed class RoleAuthorizationTests
{
    private const string ValidTestJwtKey = "RbacMatrixTestOnly_JwtSigningKey_AtLeast32Bytes!";

    [Theory]
    [InlineData("/test/rbac/manager")]
    [InlineData("/test/rbac/frontdesk")]
    [InlineData("/test/rbac/coach-filter")]
    [InlineData("/test/rbac/member")]
    public async Task ProtectedRoutes_WithoutBearerToken_Return401ProblemDetails(string route)
    {
        await using var app = await CreateRbacTestApplicationAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        var response = await client.GetAsync(route);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(401, json.RootElement.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrWhiteSpace(json.RootElement.GetProperty("message").GetString()));
    }

    [Theory]
    [InlineData(RoleNames.CenterManager, "/test/rbac/manager", HttpStatusCode.OK)]
    [InlineData(RoleNames.Receptionist, "/test/rbac/manager", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Coach, "/test/rbac/manager", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Member, "/test/rbac/manager", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.CenterManager, "/test/rbac/frontdesk", HttpStatusCode.OK)]
    [InlineData(RoleNames.Receptionist, "/test/rbac/frontdesk", HttpStatusCode.OK)]
    [InlineData(RoleNames.Coach, "/test/rbac/frontdesk", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Member, "/test/rbac/frontdesk", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Coach, "/test/rbac/coach-filter", HttpStatusCode.OK)]
    [InlineData(RoleNames.CenterManager, "/test/rbac/coach-filter", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Receptionist, "/test/rbac/coach-filter", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Member, "/test/rbac/coach-filter", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Member, "/test/rbac/member", HttpStatusCode.OK)]
    [InlineData(RoleNames.CenterManager, "/test/rbac/member", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Receptionist, "/test/rbac/member", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Coach, "/test/rbac/member", HttpStatusCode.Forbidden)]
    public async Task ProtectedRoutes_EnforceStrictFourRoleAuthorizationMatrix(
        string roleName,
        string route,
        HttpStatusCode expectedStatus)
    {
        await using var app = await CreateRbacTestApplicationAsync();
        var tokenService = app.Services.GetRequiredService<ITokenService>();
        var token = tokenService.GenerateJwtToken(
            new User
            {
                Id = Guid.NewGuid(),
                FullName = $"Test {roleName}",
                Email = $"{roleName}@smartgym.com",
                Status = true
            },
            roleName);

        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var response = await client.GetAsync(route);

        Assert.Equal(expectedStatus, response.StatusCode);

        if (expectedStatus == HttpStatusCode.Forbidden)
        {
            using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            Assert.Equal(403, json.RootElement.GetProperty("status").GetInt32());
            Assert.False(string.IsNullOrWhiteSpace(json.RootElement.GetProperty("message").GetString()));
        }
    }

    [Theory]
    [InlineData(RoleNames.CenterManager, "/suspend", HttpStatusCode.OK)]
    [InlineData(RoleNames.Receptionist, "/suspend", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Coach, "/suspend", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Member, "/suspend", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.CenterManager, "/reactivate", HttpStatusCode.OK)]
    [InlineData(RoleNames.Receptionist, "/reactivate", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Coach, "/reactivate", HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Member, "/reactivate", HttpStatusCode.Forbidden)]
    public async Task SubscriptionLifecycleEndpoints_RequireCenterManager(
        string roleName,
        string action,
        HttpStatusCode expectedStatus)
    {
        await using var app = await CreateRbacTestApplicationAsync();
        var tokenService = app.Services.GetRequiredService<ITokenService>();
        var token = tokenService.GenerateJwtToken(
            new User
            {
                Id = Guid.NewGuid(),
                FullName = $"Test {roleName}",
                Email = $"{roleName}@smartgym.com",
                Status = true
            },
            roleName);

        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await client.PostAsync($"/api/subscriptions/{Guid.NewGuid()}{action}", content: null);

        Assert.Equal(expectedStatus, response.StatusCode);
    }

    [Fact]
    public async Task SubscriptionLifecycleEndpoints_RejectAnonymousRequests()
    {
        await using var app = await CreateRbacTestApplicationAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        var response = await client.PostAsync($"/api/subscriptions/{Guid.NewGuid()}/suspend", content: null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData(RoleNames.Member, HttpStatusCode.Created)]
    [InlineData(RoleNames.CenterManager, HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Receptionist, HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Coach, HttpStatusCode.Forbidden)]
    public async Task SubscribeEndpoint_AllowsOnlyMembers(string roleName, HttpStatusCode expectedStatus)
    {
        await using var app = await CreateRbacTestApplicationAsync();
        var tokenService = app.Services.GetRequiredService<ITokenService>();
        var token = tokenService.GenerateJwtToken(
            new User
            {
                Id = Guid.NewGuid(),
                FullName = $"Test {roleName}",
                Email = $"{roleName}@smartgym.com",
                Status = true
            },
            roleName);

        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await client.PostAsJsonAsync("/api/subscriptions", new SubscriptionWriteRequest("test", "monthly"));

        Assert.Equal(expectedStatus, response.StatusCode);
    }

    [Fact]
    public async Task SubscribeEndpoint_RejectsAnonymousRequests()
    {
        await using var app = await CreateRbacTestApplicationAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        var response = await client.PostAsJsonAsync("/api/subscriptions", new SubscriptionWriteRequest("test", "monthly"));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private static async Task<WebApplication> CreateRbacTestApplicationAsync()
    {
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
        builder.Services.AddSmartGymAuthentication(builder.Configuration);
        builder.Services.AddSmartGymAuthorization();
        builder.Services.AddSingleton<ISubscriptionService, RbacSubscriptionService>();
        builder.Services.AddSingleton<ITokenService>(
            new TokenService(Options.Create(new JwtOptions
            {
                Issuer = "SmartGym.Api",
                Audience = "SmartGym.Client",
                Secret = ValidTestJwtKey,
                ExpiresInMinutes = 60
            })));

        var app = builder.Build();
        app.UseExceptionHandler();
        app.UseAuthentication();
        app.UseAuthorization();

        app.MapGet("/test/rbac/manager", () => Results.Ok(new { ok = true }))
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly);

        app.MapGet("/test/rbac/frontdesk", () => Results.Ok(new { ok = true }))
            .RequireAuthorization(AuthorizationPolicies.FrontDeskOrManager);

        app.MapGet("/test/rbac/coach-filter", () => Results.Ok(new { ok = true }))
            .RequireRoles(UserRole.Coach);

        app.MapGet("/test/rbac/member", () => Results.Ok(new { ok = true }))
            .RequireAuthorization(AuthorizationPolicies.MemberOnly);
        app.MapSubscriptionEndpoints();

        await app.StartAsync();
        return app;
    }

    private sealed class RbacSubscriptionService : ISubscriptionService
    {
        public Task<IReadOnlyList<SubscriptionResponse>> GetMySubscriptionsAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<SubscriptionResponse>>([]);

        public Task<IReadOnlyList<SubscriptionResponse>> GetByUserAsync(Guid userId, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<SubscriptionResponse>>([]);

        public Task<SubscriptionResponse> SubscribeAsync(SubscriptionWriteRequest request, CancellationToken cancellationToken = default) =>
            Task.FromResult(CreateResponse(Guid.NewGuid()));

        public Task<SubscriptionResponse> RenewAsync(Guid subscriptionId, SubscriptionRenewalRequest request, CancellationToken cancellationToken = default) =>
            Task.FromResult(CreateResponse(subscriptionId));

        public Task<SubscriptionResponse> UpgradeAsync(Guid subscriptionId, SubscriptionUpgradeRequest request, CancellationToken cancellationToken = default) =>
            Task.FromResult(CreateResponse(subscriptionId));

        public Task<SubscriptionUpgradeQuoteResponse> PreviewUpgradeAsync(Guid subscriptionId, SubscriptionUpgradeRequest request, CancellationToken cancellationToken = default) =>
            Task.FromResult(new SubscriptionUpgradeQuoteResponse(subscriptionId, request.PackageId, "Test", request.BillingPeriod, request.Quantity, 0m, 0m, 0m, DateTime.UtcNow.Date, DateTime.UtcNow.Date.AddMonths(1)));

        public Task<SubscriptionResponse> CancelAsync(Guid subscriptionId, CancellationToken cancellationToken = default) =>
            Task.FromResult(CreateResponse(subscriptionId));

        public Task<SubscriptionResponse> SuspendAsync(Guid subscriptionId, CancellationToken cancellationToken = default) =>
            Task.FromResult(CreateResponse(subscriptionId));

        public Task<SubscriptionResponse> ReactivateAsync(Guid subscriptionId, CancellationToken cancellationToken = default) =>
            Task.FromResult(CreateResponse(subscriptionId));

        private static SubscriptionResponse CreateResponse(Guid id) => new(
            id, Guid.NewGuid(), "test", "Test", "monthly", 0m, 1, SubscriptionChangeTypes.New, 0m, "cash",
            SubscriptionPaymentStatuses.Completed, DateTime.UtcNow.Date, DateTime.UtcNow.Date.AddDays(1), false, true);
    }
}
