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
using SmartGym.Application;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Reports;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Authentication;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Tests.Reports;

public sealed class ClassReportAuthorizationTests
{
    private const string ValidTestJwtKey = "ClassReportRbacTestOnly_JwtSigningKey_AtLeast32Bytes!!";

    [Theory]
    [InlineData("/api/reports/classes")]
    [InlineData("/api/reports/classes/export?format=pdf")]
    [InlineData("/api/reports/classes/export?format=xlsx")]
    [InlineData("/api/reports/classes.csv")]
    public async Task ClassReportEndpoints_WithoutToken_Return401Unauthorized(string route)
    {
        await using var app = await CreateTestAppAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        var response = await client.GetAsync(route);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData(RoleNames.Member, "/api/reports/classes")]
    [InlineData(RoleNames.Coach, "/api/reports/classes")]
    [InlineData(RoleNames.Receptionist, "/api/reports/classes")]
    [InlineData(RoleNames.Member, "/api/reports/classes/export?format=pdf")]
    [InlineData(RoleNames.Coach, "/api/reports/classes/export?format=xlsx")]
    [InlineData(RoleNames.Receptionist, "/api/reports/classes/export?format=pdf")]
    [InlineData(RoleNames.Member, "/api/reports/classes.csv")]
    [InlineData(RoleNames.Coach, "/api/reports/classes.csv")]
    [InlineData(RoleNames.Receptionist, "/api/reports/classes.csv")]
    public async Task ClassReportEndpoints_ForNonManagerRoles_Return403Forbidden(string roleName, string route)
    {
        await using var app = await CreateTestAppAsync();
        using var client = CreateAuthenticatedClient(app, roleName);

        var response = await client.GetAsync(route);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task ClassReportEndpoints_ForCenterManager_Return200WithJsonAndValidExports()
    {
        await using var app = await CreateTestAppAsync();
        using var client = CreateAuthenticatedClient(app, RoleNames.CenterManager);

        var jsonResponse = await client.GetAsync("/api/reports/classes?from=2026-12-01&to=2026-12-08");
        Assert.Equal(HttpStatusCode.OK, jsonResponse.StatusCode);
        var summary = await jsonResponse.Content.ReadFromJsonAsync<ClassReportSummary>();
        Assert.NotNull(summary);
        Assert.Equal(new DateOnly(2026, 12, 1), summary.FromDate);
        Assert.Equal(new DateOnly(2026, 12, 8), summary.ToDate);
        Assert.Equal(2, summary.TotalClasses);
        Assert.Equal(1, summary.ActiveClasses);
        Assert.Equal(1, summary.CancelledClasses);
        Assert.Equal(75m, summary.OccupancyPercent);
        Assert.Single(summary.BySport);
        Assert.Single(summary.ByFacility);
        Assert.Single(summary.ByFacilityRoom);
        Assert.Single(summary.PeakHours);
        Assert.NotNull(summary.PeakHour);
        Assert.Equal(2, summary.ClassFillRates.Count);

        var pdfResponse = await client.GetAsync("/api/reports/classes/export?format=pdf&from=2026-12-01&to=2026-12-08");
        Assert.Equal(HttpStatusCode.OK, pdfResponse.StatusCode);
        Assert.Equal(ClassReportExporter.PdfContentType, pdfResponse.Content.Headers.ContentType?.MediaType);

        var xlsxResponse = await client.GetAsync("/api/reports/classes/export?format=excel&from=2026-12-01&to=2026-12-08");
        Assert.Equal(HttpStatusCode.OK, xlsxResponse.StatusCode);
        Assert.Equal(ClassReportExporter.XlsxContentType, xlsxResponse.Content.Headers.ContentType?.MediaType);

        var csvResponse = await client.GetAsync("/api/reports/classes.csv?from=2026-12-01&to=2026-12-08");
        Assert.Equal(HttpStatusCode.OK, csvResponse.StatusCode);
        Assert.Equal("text/csv", csvResponse.Content.Headers.ContentType?.MediaType);
    }

    [Theory]
    [InlineData("/api/reports/classes?from=2026-12-10&to=2026-12-01")]
    [InlineData("/api/reports/classes?sportId=00000000-0000-0000-0000-000000000000")]
    [InlineData("/api/reports/classes?approvalStatus=unknown")]
    [InlineData("/api/reports/classes/export?format=docx")]
    public async Task ClassReportEndpoints_WithInvalidParameters_Return400BadRequest(string route)
    {
        await using var app = await CreateTestAppAsync();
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

    private static async Task<WebApplication> CreateTestAppAsync()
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

        builder.Services.AddSingleton<IClassReportRepository, SeededClassReportRepository>();
        builder.Services.AddSingleton<IClassReportExporter, ClassReportExporter>();
        builder.Services.AddClassReportApplication();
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
        app.MapClassReportEndpoints();

        await app.StartAsync();
        return app;
    }

    private sealed class SeededClassReportRepository : IClassReportRepository
    {
        private static readonly Guid SportId = Guid.NewGuid();
        private static readonly Guid FacilityId = Guid.NewGuid();

        public Task<IReadOnlyList<ClassReportRecord>> GetClassesInRangeAsync(
            DateTime fromUtc,
            DateTime toUtc,
            CancellationToken cancellationToken = default)
        {
            IReadOnlyList<ClassReportRecord> items =
            [
                new(
                    Guid.NewGuid(),
                    "Power Yoga",
                    SportId,
                    "Yoga",
                    FacilityId,
                    "Central",
                    "Studio A",
                    null,
                    null,
                    new DateTimeOffset(2026, 12, 5, 11, 0, 0, TimeSpan.Zero),
                    60,
                    20,
                    15,
                    true,
                    "approved"),
                new(
                    Guid.NewGuid(),
                    "Cancelled Yoga",
                    SportId,
                    "Yoga",
                    FacilityId,
                    "Central",
                    "Studio A",
                    null,
                    null,
                    new DateTimeOffset(2026, 12, 6, 11, 0, 0, TimeSpan.Zero),
                    60,
                    20,
                    0,
                    false,
                    "approved")
            ];

            return Task.FromResult(items);
        }
    }
}
