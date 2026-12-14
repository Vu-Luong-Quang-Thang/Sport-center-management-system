using System.Net;
using System.Net.Http.Headers;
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

namespace SmartGym.Tests.Reports;

public sealed class BookingReportAuthorizationTests
{
    private const string ValidTestJwtKey = "BookingReportRbacTestOnly_JwtSigningKey_AtLeast32Bytes!!";

    [Theory]
    [InlineData(RoleNames.Member, "/api/reports/bookings")]
    [InlineData(RoleNames.Receptionist, "/api/reports/bookings")]
    [InlineData(RoleNames.Coach, "/api/reports/bookings")]
    [InlineData(RoleNames.Member, "/api/reports/bookings.csv")]
    [InlineData(RoleNames.Receptionist, "/api/reports/bookings.csv")]
    [InlineData(RoleNames.Coach, "/api/reports/bookings.csv")]
    public async Task BookingReportEndpoints_ForNonManagerRoles_Return403Forbidden(
        string roleName,
        string route)
    {
        await using var app = await CreateTestAppAsync();
        using var client = CreateAuthenticatedClient(app, roleName);

        var response = await client.GetAsync(route);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("/api/reports/bookings")]
    [InlineData("/api/reports/bookings.csv")]
    public async Task BookingReportEndpoints_ForCenterManager_Return200(string route)
    {
        await using var app = await CreateTestAppAsync();
        using var client = CreateAuthenticatedClient(app, RoleNames.CenterManager);

        var response = await client.GetAsync($"{route}?from=2026-12-09&to=2026-12-09");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var reader = app.Services.GetRequiredService<StubBookingReportReader>();
        Assert.Equal(new DateTime(2026, 12, 8, 17, 0, 0, DateTimeKind.Utc), reader.LastFromUtc);
        Assert.Equal(new DateTime(2026, 12, 9, 17, 0, 0, DateTimeKind.Utc), reader.LastToUtc);
    }

    [Fact]
    public async Task BookingReportCsv_IncludesRoomAwareReconciliationRows()
    {
        await using var app = await CreateTestAppAsync();
        using var client = CreateAuthenticatedClient(app, RoleNames.CenterManager);

        var csv = await client.GetStringAsync("/api/reports/bookings.csv?from=2026-12-09&to=2026-12-09");

        Assert.Contains("room_id,room_name,class_capacity,room_max_capacity,effective_capacity", csv);
        Assert.Contains("\"Yoga, nâng cao\"", csv);
        Assert.Contains("\"Studio A\"", csv);
        Assert.Contains(",15,10,10,", csv);

        var rows = csv.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var expectedColumnCount = CountCsvColumns(rows[0]);
        Assert.Equal(26, expectedColumnCount);
        Assert.All(rows, row => Assert.Equal(expectedColumnCount, CountCsvColumns(row)));
    }

    private static int CountCsvColumns(string row)
    {
        var count = 1;
        var insideQuotes = false;
        for (var index = 0; index < row.Length; index++)
        {
            if (row[index] == '"')
            {
                if (insideQuotes && index + 1 < row.Length && row[index + 1] == '"')
                    index++;
                else
                    insideQuotes = !insideQuotes;
            }
            else if (row[index] == ',' && !insideQuotes)
            {
                count++;
            }
        }

        return count;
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
        builder.Services.AddSingleton<StubBookingReportReader>();
        builder.Services.AddSingleton<IBookingReportReader>(
            services => services.GetRequiredService<StubBookingReportReader>());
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
        app.MapBookingReportEndpoints();

        await app.StartAsync();
        return app;
    }

    private sealed class StubBookingReportReader : IBookingReportReader
    {
        public DateTime LastFromUtc { get; private set; }

        public DateTime LastToUtc { get; private set; }

        public Task<BookingReportSummary> GetAsync(
            DateTime fromUtc,
            DateTime toUtc,
            CancellationToken cancellationToken = default)
        {
            LastFromUtc = fromUtc;
            LastToUtc = toUtc;
            return Task.FromResult(
                new BookingReportSummary(
                    fromUtc,
                    toUtc,
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                    [
                        new ClassBookingReconciliationItem(
                            Guid.Parse("10000000-0000-0000-0000-000000000001"),
                            "Yoga, nâng cao",
                            new DateTimeOffset(2026, 12, 9, 1, 0, 0, TimeSpan.Zero),
                            Guid.Parse("20000000-0000-0000-0000-000000000002"),
                            "Studio A",
                            15,
                            10,
                            10,
                            2,
                            2,
                            1,
                            0,
                            false)
                    ]));
        }
    }
}
