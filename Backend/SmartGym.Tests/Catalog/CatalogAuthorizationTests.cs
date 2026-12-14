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
using SmartGym.Api.Endpoints.Catalog;
using SmartGym.Api.Extensions;
using SmartGym.Api.Security;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Facilities;
using SmartGym.Application.Sports;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Authentication;

namespace SmartGym.Tests.Catalog;

public sealed class CatalogAuthorizationTests
{
    private const string ValidTestJwtKey = "CatalogRbacTestOnly_JwtSigningKey_AtLeast32Bytes!";

    [Fact]
    public async Task PublicCatalogGetEndpoints_AllowAnonymousAccess()
    {
        await using var app = await CreateCatalogTestAppAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/sports")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/facilities")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/catalog/options")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/facilities/{Guid.NewGuid()}/rooms")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/facilities/{Guid.NewGuid()}/sports")).StatusCode);
    }

    [Fact]
    public async Task GetCoaches_WithoutToken_Returns401Unauthorized()
    {
        await using var app = await CreateCatalogTestAppAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        var response = await client.GetAsync("/api/coaches");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData(RoleNames.CenterManager, true)]
    [InlineData(RoleNames.Receptionist, false)]
    [InlineData(RoleNames.Coach, false)]
    [InlineData(RoleNames.Member, false)]
    public async Task GetCoaches_EnforcesEmailVisibilityByRole(string roleName, bool expectEmailVisible)
    {
        await using var app = await CreateCatalogTestAppAsync();
        using var client = CreateAuthenticatedClient(app, roleName);

        var response = await client.GetAsync("/api/coaches");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var coaches = await response.Content.ReadFromJsonAsync<SportCoachSummaryResponse[]>();
        Assert.NotNull(coaches);
        var coach = Assert.Single(coaches);
        if (expectEmailVisible)
        {
            Assert.Equal("coach@smartgym.com", coach.Email);
        }
        else
        {
            Assert.Null(coach.Email);
        }
    }

    [Theory]
    [InlineData(null, false)]
    [InlineData(RoleNames.Member, false)]
    [InlineData(RoleNames.Coach, false)]
    [InlineData(RoleNames.Receptionist, false)]
    [InlineData(RoleNames.CenterManager, true)]
    public async Task GetSportCoaches_MasksEmailForAnonymousAndNonManagers_ShowsForManager(
        string? roleName,
        bool expectEmailVisible)
    {
        await using var app = await CreateCatalogTestAppAsync();
        using var client = roleName is null
            ? new HttpClient { BaseAddress = new Uri(app.Urls.Single()) }
            : CreateAuthenticatedClient(app, roleName);

        var response = await client.GetAsync($"/api/sports/{Guid.NewGuid()}/coaches");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var coaches = await response.Content.ReadFromJsonAsync<SportCoachSummaryResponse[]>();
        Assert.NotNull(coaches);
        var coach = Assert.Single(coaches);
        if (expectEmailVisible)
        {
            Assert.Equal("coach@smartgym.com", coach.Email);
        }
        else
        {
            Assert.Null(coach.Email);
        }
    }

    [Theory]
    [InlineData(RoleNames.CenterManager, HttpStatusCode.Created)]
    [InlineData(RoleNames.Receptionist, HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Coach, HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Member, HttpStatusCode.Forbidden)]
    public async Task CreateSportAndFacility_RequireCenterManagerRole(string roleName, HttpStatusCode expectedStatus)
    {
        await using var app = await CreateCatalogTestAppAsync();
        using var client = CreateAuthenticatedClient(app, roleName);

        var sportResp = await client.PostAsJsonAsync("/api/sports", new SportWriteRequest { Name = "Yoga" });
        var facilityResp = await client.PostAsJsonAsync("/api/facilities", new FacilityWriteRequest { Name = "Branch 1" });

        Assert.Equal(expectedStatus, sportResp.StatusCode);
        Assert.Equal(expectedStatus, facilityResp.StatusCode);
    }

    [Fact]
    public async Task WriteEndpoints_WithoutToken_Return401Unauthorized()
    {
        await using var app = await CreateCatalogTestAppAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        var sportResp = await client.PostAsJsonAsync("/api/sports", new SportWriteRequest { Name = "Yoga" });
        var coachSportResp = await client.PutAsJsonAsync(
            $"/api/coaches/{Guid.NewGuid()}/sports",
            new AssignCoachSportsRequest([]));

        Assert.Equal(HttpStatusCode.Unauthorized, sportResp.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, coachSportResp.StatusCode);
    }

    [Theory]
    [InlineData(RoleNames.CenterManager, HttpStatusCode.OK)]
    [InlineData(RoleNames.Receptionist, HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Coach, HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Member, HttpStatusCode.Forbidden)]
    public async Task ReplaceCoachSports_RequiresCenterManagerRole(string roleName, HttpStatusCode expectedStatus)
    {
        await using var app = await CreateCatalogTestAppAsync();
        using var client = CreateAuthenticatedClient(app, roleName);

        var resp = await client.PutAsJsonAsync(
            $"/api/coaches/{Guid.NewGuid()}/sports",
            new AssignCoachSportsRequest([]));

        Assert.Equal(expectedStatus, resp.StatusCode);
    }

    [Theory]
    [InlineData(RoleNames.CenterManager, HttpStatusCode.Created, HttpStatusCode.OK, HttpStatusCode.OK)]
    [InlineData(RoleNames.Receptionist, HttpStatusCode.Forbidden, HttpStatusCode.Forbidden, HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Coach, HttpStatusCode.Forbidden, HttpStatusCode.Forbidden, HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Member, HttpStatusCode.Forbidden, HttpStatusCode.Forbidden, HttpStatusCode.Forbidden)]
    public async Task P0RoomFacilitySportAndCoachFacilityWrites_RequireCenterManagerRole(
        string roleName,
        HttpStatusCode expectedCreateRoomStatus,
        HttpStatusCode expectedFacilitySportsStatus,
        HttpStatusCode expectedAssignCoachFacilityStatus)
    {
        await using var app = await CreateCatalogTestAppAsync();
        using var client = CreateAuthenticatedClient(app, roleName);

        var facilityId = Guid.NewGuid();
        var coachId = Guid.NewGuid();

        var roomResp = await client.PostAsJsonAsync(
            $"/api/facilities/{facilityId}/rooms",
            new RoomWriteRequest { Name = "Studio 1", MaxCapacity = 20 });
        var facilitySportsResp = await client.PutAsJsonAsync(
            $"/api/facilities/{facilityId}/sports",
            new UpdateFacilitySportsRequest([]));
        var coachFacilityResp = await client.PutAsJsonAsync(
            $"/api/coaches/{coachId}/facility",
            new AssignCoachFacilityRequest(facilityId));

        Assert.Equal(expectedCreateRoomStatus, roomResp.StatusCode);
        Assert.Equal(expectedFacilitySportsStatus, facilitySportsResp.StatusCode);
        Assert.Equal(expectedAssignCoachFacilityStatus, coachFacilityResp.StatusCode);
    }

    [Fact]
    public async Task GetFacilityCoaches_RequiresAuthAndMasksEmailForNonManagers()
    {
        await using var app = await CreateCatalogTestAppAsync();
        var facilityId = Guid.NewGuid();

        using var anon = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.GetAsync($"/api/facilities/{facilityId}/coaches")).StatusCode);

        using var coachClient = CreateAuthenticatedClient(app, RoleNames.Coach);
        var coachResp = await coachClient.GetAsync($"/api/facilities/{facilityId}/coaches");
        Assert.Equal(HttpStatusCode.OK, coachResp.StatusCode);
        var coachView = await coachResp.Content.ReadFromJsonAsync<SportCoachSummaryResponse[]>();
        Assert.NotNull(coachView);
        Assert.Null(Assert.Single(coachView).Email);

        using var managerClient = CreateAuthenticatedClient(app, RoleNames.CenterManager);
        var managerResp = await managerClient.GetAsync($"/api/facilities/{facilityId}/coaches");
        Assert.Equal(HttpStatusCode.OK, managerResp.StatusCode);
        var managerView = await managerResp.Content.ReadFromJsonAsync<SportCoachSummaryResponse[]>();
        Assert.NotNull(managerView);
        Assert.Equal("coach@smartgym.com", Assert.Single(managerView).Email);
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

    private static async Task<WebApplication> CreateCatalogTestAppAsync()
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

        builder.Services.AddSingleton<ISportService, StubSportService>();
        builder.Services.AddSingleton<IFacilityService, StubFacilityService>();
        builder.Services.AddSingleton<IFacilityCatalogService, StubFacilityCatalogService>();
        builder.Services.AddSingleton<ICoachSportService, StubCoachSportService>();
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
        app.MapSportEndpoints();
        app.MapFacilityEndpoints();
        app.MapCoachSportEndpoints();

        await app.StartAsync();
        return app;
    }

    private sealed class StubSportService : ISportService
    {
        private static SportResponse Sample(Guid id, string name = "Yoga") => new(id, name, null, null, true);
        public Task<IReadOnlyList<SportResponse>> GetSportsAsync(bool includeInactive = false, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<SportResponse>>([]);
        public Task<SportResponse> GetSportAsync(Guid id, bool includeInactive = false, CancellationToken cancellationToken = default) => Task.FromResult(Sample(id));
        public Task<SportPricingResponse> GetSportPricingAsync(Guid sportId, CancellationToken cancellationToken = default) => Task.FromResult(new SportPricingResponse(sportId, "Yoga", []));
        public Task<SportResponse> CreateSportAsync(SportWriteRequest request, CancellationToken cancellationToken = default) => Task.FromResult(Sample(Guid.NewGuid(), request.Name));
        public Task<SportResponse> UpdateSportAsync(Guid id, SportWriteRequest request, CancellationToken cancellationToken = default) => Task.FromResult(Sample(id, request.Name));
        public Task<SportResponse> DeactivateSportAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult(Sample(id));
        public Task<SportResponse> ReactivateSportAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult(Sample(id));
        public Task<SportDeleteResult> DeleteSportAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult(new SportDeleteResult(id, false));
    }

    private sealed class StubFacilityService : IFacilityService
    {
        private static FacilityResponse Sample(Guid id, string name = "Branch 1") => new(id, name, "HCMC", null, null, true);
        public Task<IReadOnlyList<FacilityResponse>> GetFacilitiesAsync(bool includeInactive = false, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<FacilityResponse>>([]);
        public Task<FacilityResponse> GetFacilityAsync(Guid id, bool includeInactive = false, CancellationToken cancellationToken = default) => Task.FromResult(Sample(id));
        public Task<FacilityResponse> CreateFacilityAsync(FacilityWriteRequest request, CancellationToken cancellationToken = default) => Task.FromResult(Sample(Guid.NewGuid(), request.Name));
        public Task<FacilityResponse> UpdateFacilityAsync(Guid id, FacilityWriteRequest request, CancellationToken cancellationToken = default) => Task.FromResult(Sample(id, request.Name));
        public Task<FacilityResponse> DeactivateFacilityAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult(Sample(id));
        public Task<FacilityResponse> ReactivateFacilityAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult(Sample(id));
        public Task<FacilityDeleteResult> DeleteFacilityAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult(new FacilityDeleteResult(id, false));
    }

    private sealed class StubCoachSportService : ICoachSportService
    {
        private static SportCoachSummaryResponse SampleCoach(bool includeEmail) =>
            new(
                Guid.NewGuid(),
                Guid.NewGuid(),
                "Coach Minh",
                includeEmail ? "coach@smartgym.com" : null,
                "Yoga",
                5,
                4.9m,
                true);

        public Task<IReadOnlyList<SportCoachSummaryResponse>> GetCoachesAsync(
            bool includeInactive = false,
            bool includeEmail = false,
            Guid? facilityId = null,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<SportCoachSummaryResponse>>([SampleCoach(includeEmail)]);

        public Task<CoachSportAssignmentResponse> GetCoachSportsAsync(Guid coachId, bool includeInactiveSports = false, CancellationToken cancellationToken = default) =>
            Task.FromResult(new CoachSportAssignmentResponse(coachId, Guid.NewGuid(), "Coach", true, []));

        public Task<IReadOnlyList<SportCoachSummaryResponse>> GetSportCoachesAsync(
            Guid sportId,
            bool includeInactiveCoaches = false,
            bool includeEmail = false,
            Guid? facilityId = null,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<SportCoachSummaryResponse>>([SampleCoach(includeEmail)]);

        public Task<CoachQualificationResponse> IsCoachQualifiedAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default) =>
            Task.FromResult(new CoachQualificationResponse(coachId, sportId, true));
        public Task<CoachSportAssignmentResponse> ReplaceCoachSportsAsync(Guid coachId, AssignCoachSportsRequest request, CancellationToken cancellationToken = default) =>
            Task.FromResult(new CoachSportAssignmentResponse(coachId, Guid.NewGuid(), "Coach", true, []));
        public Task<CoachSportAssignmentResponse> AssignSportToCoachAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default) =>
            Task.FromResult(new CoachSportAssignmentResponse(coachId, Guid.NewGuid(), "Coach", true, []));
        public Task RemoveSportFromCoachAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default) =>
            Task.CompletedTask;
    }

    private sealed class StubFacilityCatalogService : IFacilityCatalogService
    {
        private static RoomResponse SampleRoom(Guid facilityId, Guid roomId, string name = "Studio 1") =>
            new(roomId, facilityId, "Branch 1", name, 20, RoomTypes.Studio, null, null, [], true, true, DateTimeOffset.UtcNow);

        public Task<IReadOnlyList<RoomResponse>> GetFacilityRoomsAsync(Guid facilityId, Guid? sportId = null, bool includeInactive = false, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<RoomResponse>>([SampleRoom(facilityId, Guid.NewGuid())]);

        public Task<RoomResponse> CreateRoomAsync(Guid facilityId, RoomWriteRequest request, CancellationToken cancellationToken = default) =>
            Task.FromResult(SampleRoom(facilityId, Guid.NewGuid(), request.Name));

        public Task<RoomResponse> UpdateRoomAsync(Guid facilityId, Guid roomId, RoomWriteRequest request, CancellationToken cancellationToken = default) =>
            Task.FromResult(SampleRoom(facilityId, roomId, request.Name));

        public Task<RoomDeleteResult> DeleteRoomAsync(Guid facilityId, Guid roomId, CancellationToken cancellationToken = default) =>
            Task.FromResult(new RoomDeleteResult(roomId, false));

        public Task<FacilitySportsResponse> GetFacilitySportsAsync(Guid facilityId, bool includeInactive = false, CancellationToken cancellationToken = default) =>
            Task.FromResult(new FacilitySportsResponse(facilityId, "Branch 1", []));

        public Task<FacilitySportsResponse> ReplaceFacilitySportsAsync(Guid facilityId, UpdateFacilitySportsRequest request, CancellationToken cancellationToken = default) =>
            Task.FromResult(new FacilitySportsResponse(facilityId, "Branch 1", []));

        public Task<IReadOnlyList<SportCoachSummaryResponse>> GetFacilityCoachesAsync(Guid facilityId, Guid? sportId = null, bool includeInactive = false, bool includeEmail = false, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<SportCoachSummaryResponse>>([
                new(Guid.NewGuid(), Guid.NewGuid(), "Coach Minh", includeEmail ? "coach@smartgym.com" : null, "Yoga", 5, 4.9m, true, facilityId, "Branch 1")
            ]);

        public Task<CoachFacilityAssignmentResponse> AssignCoachFacilityAsync(Guid coachId, AssignCoachFacilityRequest request, CancellationToken cancellationToken = default) =>
            Task.FromResult(new CoachFacilityAssignmentResponse(coachId, Guid.NewGuid(), "Coach Minh", request.FacilityId, "Branch 1", true));
    }
}
