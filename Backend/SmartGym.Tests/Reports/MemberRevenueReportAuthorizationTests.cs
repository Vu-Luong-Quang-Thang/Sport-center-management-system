using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SmartGym.Api.Common;
using SmartGym.Api.Endpoints.Reports;
using SmartGym.Api.Extensions;
using SmartGym.Api.Security;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Reports;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Authentication;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Tests.Reports;

public sealed class MemberRevenueReportAuthorizationTests
{
    private const string ValidTestJwtKey = "ReportRbacTestOnly_JwtSigningKey_AtLeast32Bytes!!";

    [Theory]
    [InlineData("/api/reports/revenue")]
    [InlineData("/api/reports/revenue/export?format=pdf")]
    [InlineData("/api/reports/revenue/export?format=xlsx")]
    [InlineData("/api/reports/members")]
    [InlineData("/api/reports/members/export?format=pdf")]
    [InlineData("/api/reports/members/export?format=xlsx")]
    public async Task ReportEndpoints_WithoutToken_Return401Unauthorized(string route)
    {
        await using var app = await CreateReportTestAppAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        var response = await client.GetAsync(route);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData(RoleNames.Member, "/api/reports/revenue")]
    [InlineData(RoleNames.Coach, "/api/reports/revenue")]
    [InlineData(RoleNames.Receptionist, "/api/reports/revenue")]
    [InlineData(RoleNames.Member, "/api/reports/revenue/export?format=pdf")]
    [InlineData(RoleNames.Coach, "/api/reports/revenue/export?format=xlsx")]
    [InlineData(RoleNames.Receptionist, "/api/reports/members")]
    [InlineData(RoleNames.Member, "/api/reports/members")]
    [InlineData(RoleNames.Coach, "/api/reports/members/export?format=pdf")]
    [InlineData(RoleNames.Receptionist, "/api/reports/members/export?format=xlsx")]
    public async Task ReportEndpoints_ForNonManagerRoles_Return403Forbidden(string roleName, string route)
    {
        await using var app = await CreateReportTestAppAsync();
        using var client = CreateAuthenticatedClient(app, roleName);

        var response = await client.GetAsync(route);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task ReportEndpoints_ForCenterManager_Return200WithJsonAndValidExports()
    {
        await using var app = await CreateReportTestAppAsync();
        using var client = CreateAuthenticatedClient(app, RoleNames.CenterManager);

        var revResponse = await client.GetAsync("/api/reports/revenue?from=2026-12-01&to=2026-12-08&groupBy=day");
        Assert.Equal(HttpStatusCode.OK, revResponse.StatusCode);
        var revJson = await revResponse.Content.ReadFromJsonAsync<RevenueReportResponse>();
        Assert.NotNull(revJson);
        Assert.Equal(new DateOnly(2026, 12, 1), revJson.FromDate);

        var memResponse = await client.GetAsync("/api/reports/members?from=2026-12-01&to=2026-12-08&expiringWithinDays=14");
        Assert.Equal(HttpStatusCode.OK, memResponse.StatusCode);
        var memJson = await memResponse.Content.ReadFromJsonAsync<MemberReportResponse>();
        Assert.NotNull(memJson);
        Assert.Equal(14, memJson.ExpiringWithinDays);

        var revPdf = await client.GetAsync("/api/reports/revenue/export?format=pdf&from=2026-12-01&to=2026-12-08");
        Assert.Equal(HttpStatusCode.OK, revPdf.StatusCode);
        Assert.Equal(MemberRevenueReportExporter.PdfContentType, revPdf.Content.Headers.ContentType?.MediaType);

        var memXlsx = await client.GetAsync("/api/reports/members/export?format=xlsx&from=2026-12-01&to=2026-12-08");
        Assert.Equal(HttpStatusCode.OK, memXlsx.StatusCode);
        Assert.Equal(MemberRevenueReportExporter.XlsxContentType, memXlsx.Content.Headers.ContentType?.MediaType);
    }

    [Theory]
    [InlineData("/api/reports/revenue?from=2026-12-10&to=2026-12-01")]
    [InlineData("/api/reports/revenue/export?format=docx")]
    [InlineData("/api/reports/members?expiringWithinDays=0")]
    public async Task ReportEndpoints_WithInvalidParameters_Return400BadRequest(string route)
    {
        await using var app = await CreateReportTestAppAsync();
        using var client = CreateAuthenticatedClient(app, RoleNames.CenterManager);

        var response = await client.GetAsync(route);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    private static HttpClient CreateAuthenticatedClient(WebApplication app, string roleName)
    {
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

        var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private static async Task<WebApplication> CreateReportTestAppAsync()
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
        builder.Services.AddHttpContextAccessor();
        builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
        builder.Services.AddSmartGymAuthentication(builder.Configuration);
        builder.Services.AddSmartGymAuthorization();

        builder.Services.AddSingleton<IMemberRevenueReportRepository, EmptyReportRepository>();
        builder.Services.AddSingleton<IMemberRevenueReportExporter, MemberRevenueReportExporter>();
        builder.Services.AddScoped<IMemberRevenueReportService, MemberRevenueReportService>();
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
        app.MapMemberRevenueReportEndpoints();

        await app.StartAsync();
        return app;
    }

    private sealed class EmptyReportRepository : IMemberRevenueReportRepository
    {
        public Task<IReadOnlyList<RevenueInvoiceRecord>> GetRevenueInvoicesAsync(DateTime previousPeriodStartUtc, DateTime periodEndExclusiveUtc, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<RevenueInvoiceRecord>>([]);
        public Task<IReadOnlyList<MemberAccountRecord>> GetMemberAccountsAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<MemberAccountRecord>>([]);
        public Task<IReadOnlyList<MemberSubscriptionRecord>> GetMemberSubscriptionsAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<MemberSubscriptionRecord>>([]);
    }
}
