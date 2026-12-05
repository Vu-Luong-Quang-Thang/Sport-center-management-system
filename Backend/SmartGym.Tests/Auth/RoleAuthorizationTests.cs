using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SmartGym.Api.Common;
using SmartGym.Api.Extensions;
using SmartGym.Api.Filters;
using SmartGym.Api.Security;
using SmartGym.Application.Abstractions.Authentication;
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

        await app.StartAsync();
        return app;
    }
}
