using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SmartGym.Api.Common;
using SmartGym.Api.Extensions;
using SmartGym.Api.Security;
using SmartGym.Application;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Classes;
using SmartGym.Domain.Bookings;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Authentication;
using SmartGym.Infrastructure.Classes;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Classes;

public sealed class ClassEndpointsIntegrationTests
{
    private const string ValidTestJwtKey = "ClassSchedulingIntegrationTestOnly_JwtKey_32B!";

    [Fact]
    public async Task ClassSchedulingEndpoints_EnforceRbac_AndCompleteLifecycleOverHttp()
    {
        var fixture = await CreateHttpFixtureAsync();
        await using var app = fixture.App;
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        // 1. Unauthenticated access to protected scheduling endpoints -> 401
        var unauthPreview = await client.PostAsJsonAsync("/api/classes/schedule-preview", new SchedulePreviewRequest());
        Assert.Equal(HttpStatusCode.Unauthorized, unauthPreview.StatusCode);

        var unauthCreate = await client.PostAsJsonAsync("/api/classes", new CreateClassRequest());
        Assert.Equal(HttpStatusCode.Unauthorized, unauthCreate.StatusCode);

        // 2. Member cannot call schedule-preview or create/propose classes -> 403
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.MemberToken);
        var memberPreview = await client.PostAsJsonAsync("/api/classes/schedule-preview", new SchedulePreviewRequest
        {
            ScheduleType = "ONE_TIME",
            StartDate = new DateOnly(2026, 12, 20),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60
        });
        Assert.Equal(HttpStatusCode.Forbidden, memberPreview.StatusCode);

        var memberPropose = await client.PostAsJsonAsync("/api/classes/proposals", new CreateClassProposalRequest());
        Assert.Equal(HttpStatusCode.Forbidden, memberPropose.StatusCode);

        // 3. Manager can preview < 24h ahead; Coach requires >= 24h lead time
        var nowVn = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(7));
        var shortNoticeDate = nowVn.Hour < 19
            ? DateOnly.FromDateTime(nowVn.Date)
            : DateOnly.FromDateTime(nowVn.Date.AddDays(1));
        var shortNoticeTime = nowVn.Hour < 19 ? new TimeOnly(20, 0) : new TimeOnly(10, 0);
        var shortNoticeRequest = new SchedulePreviewRequest
        {
            ScheduleType = "ONE_TIME",
            StartDate = shortNoticeDate,
            StartTime = shortNoticeTime,
            DurationMinutes = 60
        };

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.ManagerToken);
        var managerShortPreviewRes = await client.PostAsJsonAsync("/api/classes/schedule-preview", shortNoticeRequest);
        Assert.Equal(HttpStatusCode.OK, managerShortPreviewRes.StatusCode);
        var managerShortPreview = await managerShortPreviewRes.Content.ReadFromJsonAsync<SchedulePreviewResult>();
        Assert.NotNull(managerShortPreview);
        Assert.True(managerShortPreview.IsValid);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.CoachToken);
        var coachShortPreviewRes = await client.PostAsJsonAsync("/api/classes/schedule-preview", shortNoticeRequest);
        Assert.Equal(HttpStatusCode.OK, coachShortPreviewRes.StatusCode);
        var coachShortPreview = await coachShortPreviewRes.Content.ReadFromJsonAsync<SchedulePreviewResult>();
        Assert.NotNull(coachShortPreview);
        Assert.False(coachShortPreview.IsValid);

        var previewDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(10));
        var previewRes = await client.PostAsJsonAsync("/api/classes/schedule-preview", new SchedulePreviewRequest
        {
            ScheduleType = "ONE_TIME",
            StartDate = previewDate,
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60
        });
        Assert.Equal(HttpStatusCode.OK, previewRes.StatusCode);
        var previewBody = await previewRes.Content.ReadFromJsonAsync<SchedulePreviewResult>();
        Assert.NotNull(previewBody);
        Assert.True(previewBody.IsValid);

        var proposeRes = await client.PostAsJsonAsync("/api/classes/proposals", new CreateClassProposalRequest
        {
            SportId = fixture.SportId,
            FacilityId = fixture.FacilityId,
            ClassName = "Coach Yoga Proposal",
            StartDate = previewDate,
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 15,
            Level = "Beginner",
            Room = "Studio A"
        });
        Assert.Equal(HttpStatusCode.Created, proposeRes.StatusCode);
        var proposed = await proposeRes.Content.ReadFromJsonAsync<List<ClassResponse>>();
        Assert.NotNull(proposed);
        Assert.Single(proposed);
        var proposalId = proposed[0].Id;
        Assert.Equal("pending", proposed[0].ApprovalStatus);

        var myProposalsRes = await client.GetAsync("/api/classes/proposals/my?approvalStatus=pending");
        Assert.Equal(HttpStatusCode.OK, myProposalsRes.StatusCode);
        var myProposals = await myProposalsRes.Content.ReadFromJsonAsync<List<ClassResponse>>();
        Assert.NotNull(myProposals);
        Assert.Contains(myProposals, x => x.Id == proposalId);

        // Other coach cannot see Coach1's pending proposal -> 404
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.Coach2Token);
        var otherCoachPendingDetailRes = await client.GetAsync($"/api/classes/{proposalId}");
        Assert.Equal(HttpStatusCode.NotFound, otherCoachPendingDetailRes.StatusCode);

        // Manager cannot update an unapproved pending proposal via PUT /api/classes/{id} -> 409 Conflict
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.ManagerToken);
        var editPendingRes = await client.PutAsJsonAsync($"/api/classes/{proposalId}", new UpdateClassRequest
        {
            SportId = fixture.SportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.CoachId,
            ClassName = "Should Fail While Pending",
            ScheduleTime = proposed[0].ScheduleTime,
            DurationMinutes = 60,
            Capacity = 15,
            Room = "Studio A"
        });
        Assert.Equal(HttpStatusCode.Conflict, editPendingRes.StatusCode);

        // Coach cannot approve their own proposal -> 403
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.CoachToken);
        var coachApprove = await client.PutAsync($"/api/classes/{proposalId}/approve", null);
        Assert.Equal(HttpStatusCode.Forbidden, coachApprove.StatusCode);

        // 4. Manager sees pending proposal, approves it, creates another class, filters, updates, and cancels
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.ManagerToken);

        var pendingRes = await client.GetAsync("/api/classes/proposals/pending");
        Assert.Equal(HttpStatusCode.OK, pendingRes.StatusCode);
        var pendingList = await pendingRes.Content.ReadFromJsonAsync<List<ClassResponse>>();
        Assert.NotNull(pendingList);
        Assert.Contains(pendingList, x => x.Id == proposalId);

        var approveRes = await client.PutAsync($"/api/classes/{proposalId}/approve", null);
        Assert.Equal(HttpStatusCode.OK, approveRes.StatusCode);

        // Seed an active booking to verify enrolled-member privacy and cancel cascade over HTTP
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SmartGymDbContext>();
            var approvedClass = await db.Classes.SingleAsync(c => c.Id == proposalId);
            approvedClass.ReserveSeat();
            db.ClassBookings.Add(new ClassBooking(
                Guid.NewGuid(),
                fixture.MemberUserId,
                proposalId,
                null,
                BookingStatus.Confirmed,
                DateTimeOffset.UtcNow));
            await db.SaveChangesAsync();
        }

        // 5. Public query endpoints filter cleanly and hide enrolled members from non-staff
        client.DefaultRequestHeaders.Authorization = null;
        var allPublicRes = await client.GetAsync($"/api/classes?sportId={fixture.SportId}&room=Studio%20A");
        Assert.Equal(HttpStatusCode.OK, allPublicRes.StatusCode);
        var allPublic = await allPublicRes.Content.ReadFromJsonAsync<List<ClassResponse>>();
        Assert.NotNull(allPublic);
        Assert.Contains(allPublic, x => x.Id == proposalId);

        var availableRes = await client.GetAsync($"/api/classes/available?sportId={fixture.SportId}&level=Beginner");
        Assert.Equal(HttpStatusCode.OK, availableRes.StatusCode);
        var availableClasses = await availableRes.Content.ReadFromJsonAsync<List<ClassResponse>>();
        Assert.NotNull(availableClasses);
        Assert.Contains(availableClasses, x => x.Id == proposalId);

        var anonDetailRes = await client.GetAsync($"/api/classes/{proposalId}");
        Assert.Equal(HttpStatusCode.OK, anonDetailRes.StatusCode);
        var anonDetail = await anonDetailRes.Content.ReadFromJsonAsync<ClassDetailResponse>();
        Assert.NotNull(anonDetail);
        Assert.Empty(anonDetail.EnrolledMembers);

        // Unassigned coach (Coach2) does not see enrolled members -> []
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.Coach2Token);
        var coach2DetailRes = await client.GetAsync($"/api/classes/{proposalId}");
        Assert.Equal(HttpStatusCode.OK, coach2DetailRes.StatusCode);
        var coach2Detail = await coach2DetailRes.Content.ReadFromJsonAsync<ClassDetailResponse>();
        Assert.NotNull(coach2Detail);
        Assert.Empty(coach2Detail.EnrolledMembers);

        // Assigned coach (Coach1), Receptionist, and CenterManager see enrolled members
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.CoachToken);
        var ownerCoachDetailRes = await client.GetAsync($"/api/classes/{proposalId}");
        Assert.Equal(HttpStatusCode.OK, ownerCoachDetailRes.StatusCode);
        var ownerCoachDetail = await ownerCoachDetailRes.Content.ReadFromJsonAsync<ClassDetailResponse>();
        Assert.NotNull(ownerCoachDetail);
        Assert.Single(ownerCoachDetail.EnrolledMembers);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.ReceptionistToken);
        var receptionistDetailRes = await client.GetAsync($"/api/classes/{proposalId}");
        Assert.Equal(HttpStatusCode.OK, receptionistDetailRes.StatusCode);
        var receptionistDetail = await receptionistDetailRes.Content.ReadFromJsonAsync<ClassDetailResponse>();
        Assert.NotNull(receptionistDetail);
        Assert.Single(receptionistDetail.EnrolledMembers);

        // Staff detail includes enrolled members
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.ManagerToken);
        var staffDetailRes = await client.GetAsync($"/api/classes/{proposalId}");
        Assert.Equal(HttpStatusCode.OK, staffDetailRes.StatusCode);
        var staffDetail = await staffDetailRes.Content.ReadFromJsonAsync<ClassDetailResponse>();
        Assert.NotNull(staffDetail);
        Assert.Single(staffDetail.EnrolledMembers);

        // 6. Coach withdraws a second proposal; Manager rejects a third proposal
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.CoachToken);
        var secondDate = previewDate.AddDays(1);
        var propose2Res = await client.PostAsJsonAsync("/api/classes/proposals", new CreateClassProposalRequest
        {
            SportId = fixture.SportId,
            FacilityId = fixture.FacilityId,
            ClassName = "Coach Withdraw Proposal",
            StartDate = secondDate,
            StartTime = new TimeOnly(10, 0),
            DurationMinutes = 60,
            Capacity = 15,
            Room = "Studio A"
        });
        Assert.Equal(HttpStatusCode.Created, propose2Res.StatusCode);
        var proposal2Id = (await propose2Res.Content.ReadFromJsonAsync<List<ClassResponse>>())![0].Id;

        var withdrawRes = await client.DeleteAsync($"/api/classes/proposals/{proposal2Id}");
        Assert.Equal(HttpStatusCode.OK, withdrawRes.StatusCode);

        var propose3Res = await client.PostAsJsonAsync("/api/classes/proposals", new CreateClassProposalRequest
        {
            SportId = fixture.SportId,
            FacilityId = fixture.FacilityId,
            ClassName = "Coach Reject Proposal",
            StartDate = secondDate,
            StartTime = new TimeOnly(14, 0),
            DurationMinutes = 60,
            Capacity = 15,
            Room = "Studio A"
        });
        Assert.Equal(HttpStatusCode.Created, propose3Res.StatusCode);
        var proposal3Id = (await propose3Res.Content.ReadFromJsonAsync<List<ClassResponse>>())![0].Id;

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.ManagerToken);
        var badRejectRes = await client.PutAsJsonAsync($"/api/classes/{proposal3Id}/reject", new RejectClassProposalRequest(""));
        Assert.Equal(HttpStatusCode.BadRequest, badRejectRes.StatusCode);

        var rejectRes = await client.PutAsJsonAsync($"/api/classes/{proposal3Id}/reject", new RejectClassProposalRequest("Chưa đủ điều kiện mở lớp"));
        Assert.Equal(HttpStatusCode.OK, rejectRes.StatusCode);

        // 7. Manager creates direct class, updates and cancels the approved class
        var createDirectRes = await client.PostAsJsonAsync("/api/classes", new CreateClassRequest
        {
            SportId = fixture.SportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.CoachId,
            ClassName = "Manager Direct Yoga",
            StartDate = secondDate,
            StartTime = new TimeOnly(16, 0),
            DurationMinutes = 60,
            Capacity = 20,
            Level = "Intermediate",
            Room = "Studio C"
        });
        Assert.Equal(HttpStatusCode.Created, createDirectRes.StatusCode);

        var updateRes = await client.PutAsJsonAsync($"/api/classes/{proposalId}", new UpdateClassRequest
        {
            SportId = fixture.SportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.CoachId,
            ClassName = "Coach Yoga Approved Updated",
            ScheduleTime = proposed[0].ScheduleTime.AddHours(1),
            DurationMinutes = 60,
            Capacity = 20,
            Level = "All Levels",
            Room = "Studio B",
            Reason = "Upgrade room"
        });
        Assert.Equal(HttpStatusCode.OK, updateRes.StatusCode);
        var updated = await updateRes.Content.ReadFromJsonAsync<ClassResponse>();
        Assert.NotNull(updated);
        Assert.Equal("Studio B", updated.Room);

        var cancelRes = await client.PostAsync($"/api/classes/{proposalId}/cancel", null);
        Assert.Equal(HttpStatusCode.OK, cancelRes.StatusCode);
        var cancelBody = await cancelRes.Content.ReadFromJsonAsync<ClassActionResponse>();
        Assert.NotNull(cancelBody);
        Assert.False(cancelBody.Status);
        Assert.Equal(1, cancelBody.AffectedBookings);
    }

    [Fact]
    public async Task ClassSchedulingP0Endpoints_EnforceRoomCapacity_Availability_AndMultiConflictDetails()
    {
        var fixture = await CreateHttpFixtureAsync();
        await using var app = fixture.App;
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        var startDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(12));
        var session2Date = startDate.AddDays(7);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.ManagerToken);

        // 1. Over-capacity (> room max 10) -> 400 BadRequest
        var overCapacityRes = await client.PostAsJsonAsync("/api/classes", new CreateClassRequest
        {
            SportId = fixture.SportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.CoachId,
            RoomId = fixture.RoomId,
            ClassName = "Quá Sức Chứa Phòng",
            StartDate = startDate,
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 15,
            Level = "beginner"
        });
        Assert.Equal(HttpStatusCode.BadRequest, overCapacityRes.StatusCode);

        // 2. Seed two existing classes in RoomId on startDate & startDate + 7 days (09:00-10:00)
        var seed1Res = await client.PostAsJsonAsync("/api/classes", new CreateClassRequest
        {
            SportId = fixture.SportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.CoachId,
            RoomId = fixture.RoomId,
            ClassName = "Yoga Buổi 1 Đã Có",
            StartDate = startDate,
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 10,
            Level = "beginner"
        });
        Assert.Equal(HttpStatusCode.Created, seed1Res.StatusCode);

        var seed2Res = await client.PostAsJsonAsync("/api/classes", new CreateClassRequest
        {
            SportId = fixture.SportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.CoachId,
            RoomId = fixture.RoomId,
            ClassName = "Yoga Buổi 2 Đã Có",
            StartDate = session2Date,
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 10,
            Level = "beginner"
        });
        Assert.Equal(HttpStatusCode.Created, seed2Res.StatusCode);

        // 3. Schedule preview evaluates DB overlaps across all recurring sessions
        var previewConflictRes = await client.PostAsJsonAsync("/api/classes/schedule-preview", new SchedulePreviewRequest
        {
            FacilityId = fixture.FacilityId,
            RoomId = fixture.RoomId,
            CoachId = fixture.CoachId,
            ScheduleType = "RECURRING",
            StartDate = startDate,
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            DaysOfWeek = [startDate.DayOfWeek],
            EndMode = ScheduleEndModes.BySessions,
            TotalSessions = 2
        });
        Assert.Equal(HttpStatusCode.OK, previewConflictRes.StatusCode);
        var previewConflict = await previewConflictRes.Content.ReadFromJsonAsync<SchedulePreviewResult>();
        Assert.NotNull(previewConflict);
        Assert.True(previewConflict.HasConflicts);
        Assert.True(previewConflict.ConflictCount >= 2);
        Assert.NotNull(previewConflict.Conflicts);
        Assert.Contains(previewConflict.Conflicts, c => c.SessionNumber == 1);
        Assert.Contains(previewConflict.Conflicts, c => c.SessionNumber == 2);

        // 4. Submitting conflicting series -> 409 Conflict with ProblemDetails.conflicts array
        var createConflictRes = await client.PostAsJsonAsync("/api/classes", new CreateClassRequest
        {
            SportId = fixture.SportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.CoachId,
            RoomId = fixture.RoomId,
            ClassName = "Yoga Chuỗi Bị Trùng",
            ScheduleType = "RECURRING",
            StartDate = startDate,
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 10,
            Level = "beginner",
            DaysOfWeek = [startDate.DayOfWeek],
            EndMode = ScheduleEndModes.BySessions,
            TotalSessions = 2
        });
        Assert.Equal(HttpStatusCode.Conflict, createConflictRes.StatusCode);
        using var conflictDoc = JsonDocument.Parse(await createConflictRes.Content.ReadAsStringAsync());
        Assert.True(conflictDoc.RootElement.TryGetProperty("conflicts", out var conflictsJson));
        Assert.True(conflictsJson.GetArrayLength() >= 2);

        // 5. Room availability endpoint returns busy & free slots and enforces RBAC
        var dateParam = startDate.ToString("yyyy-MM-dd");
        var availManagerRes = await client.GetAsync($"/api/facilities/{fixture.FacilityId}/rooms/{fixture.RoomId}/availability?date={dateParam}");
        Assert.Equal(HttpStatusCode.OK, availManagerRes.StatusCode);
        var availability = await availManagerRes.Content.ReadFromJsonAsync<RoomAvailabilityResponse>();
        Assert.NotNull(availability);
        Assert.Single(availability.BusySlots);
        Assert.Equal("09:00", availability.BusySlots[0].StartTime);
        Assert.Equal("10:00", availability.BusySlots[0].EndTime);
        Assert.Equal(2, availability.FreeSlots.Count);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.CoachToken);
        var availCoachRes = await client.GetAsync($"/api/facilities/{fixture.FacilityId}/rooms/{fixture.RoomId}/availability?date={dateParam}");
        Assert.Equal(HttpStatusCode.OK, availCoachRes.StatusCode);

        var availOtherFacilityCoachRes = await client.GetAsync($"/api/facilities/{fixture.OtherFacilityId}/rooms/{fixture.RoomId}/availability?date={dateParam}");
        Assert.Equal(HttpStatusCode.Forbidden, availOtherFacilityCoachRes.StatusCode);

        var availOtherCoachRes = await client.GetAsync($"/api/facilities/{fixture.FacilityId}/rooms/{fixture.RoomId}/availability?date={dateParam}&coachId={fixture.Coach2Id}");
        Assert.Equal(HttpStatusCode.Forbidden, availOtherCoachRes.StatusCode);

        var previewOtherCoachRes = await client.PostAsJsonAsync("/api/classes/schedule-preview", new SchedulePreviewRequest
        {
            FacilityId = fixture.FacilityId,
            RoomId = fixture.RoomId,
            CoachId = fixture.Coach2Id,
            ScheduleType = "ONE_TIME",
            StartDate = startDate,
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60
        });
        Assert.Equal(HttpStatusCode.Forbidden, previewOtherCoachRes.StatusCode);

        var previewOtherFacilityRes = await client.PostAsJsonAsync("/api/classes/schedule-preview", new SchedulePreviewRequest
        {
            FacilityId = fixture.OtherFacilityId,
            ScheduleType = "ONE_TIME",
            StartDate = startDate,
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60
        });
        Assert.Equal(HttpStatusCode.Forbidden, previewOtherFacilityRes.StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.MemberToken);
        var availMemberRes = await client.GetAsync($"/api/facilities/{fixture.FacilityId}/rooms/{fixture.RoomId}/availability?date={dateParam}");
        Assert.Equal(HttpStatusCode.Forbidden, availMemberRes.StatusCode);
    }

    private static async Task<HttpTestFixture> CreateHttpFixtureAsync()
    {
        var dbName = $"classes-http-tests-{Guid.NewGuid()}";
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
        builder.Services.AddApplication();

        var sportId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();
        var otherFacilityId = Guid.NewGuid();
        var roomId = Guid.NewGuid();
        var coachId = Guid.NewGuid();
        var coachUserId = Guid.NewGuid();
        var coach2Id = Guid.NewGuid();
        var coach2UserId = Guid.NewGuid();
        var receptionistUserId = Guid.NewGuid();
        var managerUserId = Guid.NewGuid();
        var memberUserId = Guid.NewGuid();

        builder.Services.AddDbContext<SmartGymDbContext>(options => options.UseInMemoryDatabase(dbName));
        builder.Services.AddScoped<IClassSchedulingRepository, ClassSchedulingRepository>();
        builder.Services.AddScoped<ISchedulingReferenceReader>(sp =>
            new InMemoryReferenceReader(
                sp.GetRequiredService<SmartGymDbContext>(),
                sportId,
                facilityId,
                otherFacilityId,
                roomId,
                coachId,
                coachUserId,
                coach2Id,
                coach2UserId));
        builder.Services.AddSingleton<IClassNotificationAndAuditWriter, NoOpSideEffectsWriter>();
        builder.Services.AddSingleton<ITokenService>(new TokenService(
            Microsoft.Extensions.Options.Options.Create(new JwtOptions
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
        app.MapSmartGymEndpoints();

        await app.StartAsync();

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SmartGymDbContext>();
            var memberRole = new Role { Id = Guid.NewGuid(), Name = RoleNames.Member };
            db.Roles.Add(memberRole);
            db.Users.Add(new User
            {
                Id = memberUserId,
                RoleId = memberRole.Id,
                Role = memberRole,
                FullName = "Nguyen Van Hoi Vien",
                Email = "member@smartgym.com",
                MemberCode = "MB-0001",
                Status = true
            });
            await db.SaveChangesAsync();
        }

        var tokenService = app.Services.GetRequiredService<ITokenService>();
        var managerToken = tokenService.GenerateJwtToken(
            new User { Id = managerUserId, FullName = "Manager", Email = "manager@smartgym.com", Status = true },
            RoleNames.CenterManager);
        var receptionistToken = tokenService.GenerateJwtToken(
            new User { Id = receptionistUserId, FullName = "Receptionist", Email = "receptionist@smartgym.com", Status = true },
            RoleNames.Receptionist);
        var coachToken = tokenService.GenerateJwtToken(
            new User { Id = coachUserId, FullName = "Coach", Email = "coach@smartgym.com", Status = true },
            RoleNames.Coach);
        var coach2Token = tokenService.GenerateJwtToken(
            new User { Id = coach2UserId, FullName = "Coach Two", Email = "coach2@smartgym.com", Status = true },
            RoleNames.Coach);
        var memberToken = tokenService.GenerateJwtToken(
            new User { Id = memberUserId, FullName = "Member", Email = "member@smartgym.com", Status = true },
            RoleNames.Member);

        return new HttpTestFixture(
            app,
            sportId,
            facilityId,
            otherFacilityId,
            roomId,
            coachId,
            coach2Id,
            memberUserId,
            managerToken,
            receptionistToken,
            coachToken,
            coach2Token,
            memberToken);
    }

    private sealed record HttpTestFixture(
        WebApplication App,
        Guid SportId,
        Guid FacilityId,
        Guid OtherFacilityId,
        Guid RoomId,
        Guid CoachId,
        Guid Coach2Id,
        Guid MemberUserId,
        string ManagerToken,
        string ReceptionistToken,
        string CoachToken,
        string Coach2Token,
        string MemberToken);

    private sealed class InMemoryReferenceReader(
        SmartGymDbContext db,
        Guid sportId,
        Guid facilityId,
        Guid otherFacilityId,
        Guid roomId,
        Guid coachId,
        Guid coachUserId,
        Guid coach2Id,
        Guid coach2UserId) : ISchedulingReferenceReader
    {
        private readonly SchedulingReferenceReader _inner = new(db);

        public Task<SportReference?> GetSportAsync(Guid id, CancellationToken cancellationToken = default) =>
            Task.FromResult(id == sportId ? new SportReference(sportId, "Yoga", true) : null);

        public Task<FacilityReference?> GetFacilityAsync(Guid id, CancellationToken cancellationToken = default) =>
            Task.FromResult(
                id == facilityId
                    ? new FacilityReference(facilityId, "Center A", true)
                    : id == otherFacilityId
                        ? new FacilityReference(otherFacilityId, "Center B", true)
                        : null);

        public Task<CoachReference?> GetCoachAsync(Guid id, CancellationToken cancellationToken = default) =>
            Task.FromResult(
                id == coachId
                    ? new CoachReference(coachId, coachUserId, "Coach An", true, facilityId)
                    : id == coach2Id
                        ? new CoachReference(coach2Id, coach2UserId, "Coach Binh", true, facilityId)
                        : null);

        public Task<CoachReference?> GetCoachByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) =>
            Task.FromResult(
                userId == coachUserId
                    ? new CoachReference(coachId, coachUserId, "Coach An", true, facilityId)
                    : userId == coach2UserId
                        ? new CoachReference(coach2Id, coach2UserId, "Coach Binh", true, facilityId)
                        : null);

        public Task<RoomReference?> GetRoomAsync(Guid id, CancellationToken cancellationToken = default) =>
            Task.FromResult(
                id == roomId
                    ? new RoomReference(roomId, "Room 10", 10, facilityId, true)
                    : null);

        public Task<bool> IsSportOfferedAtFacilityAsync(Guid fId, Guid sId, CancellationToken cancellationToken = default) =>
            Task.FromResult(fId == facilityId && sId == sportId);

        public Task<bool> HasCoachSportSpecializationAsync(Guid cId, Guid sId, CancellationToken cancellationToken = default) =>
            Task.FromResult((cId == coachId || cId == coach2Id) && sId == sportId);

        public Task<IReadOnlyDictionary<Guid, string>> GetSportNamesAsync(
            IReadOnlyCollection<Guid> sportIds,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyDictionary<Guid, string>>(
                sportIds.Contains(sportId) ? new Dictionary<Guid, string> { [sportId] = "Yoga" } : new Dictionary<Guid, string>());

        public Task<IReadOnlyDictionary<Guid, string>> GetFacilityNamesAsync(
            IReadOnlyCollection<Guid> facilityIds,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyDictionary<Guid, string>>(
                facilityIds.Contains(facilityId) ? new Dictionary<Guid, string> { [facilityId] = "Center A" } : new Dictionary<Guid, string>());

        public Task<IReadOnlyDictionary<Guid, string>> GetCoachNamesAsync(
            IReadOnlyCollection<Guid> coachIds,
            CancellationToken cancellationToken = default)
        {
            var result = new Dictionary<Guid, string>();
            if (coachIds.Contains(coachId))
                result[coachId] = "Coach An";
            if (coachIds.Contains(coach2Id))
                result[coach2Id] = "Coach Binh";
            return Task.FromResult<IReadOnlyDictionary<Guid, string>>(result);
        }

        public Task<IReadOnlyDictionary<Guid, RoomReference>> GetRoomsAsync(
            IReadOnlyCollection<Guid> roomIds,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyDictionary<Guid, RoomReference>>(
                roomIds.Contains(roomId)
                    ? new Dictionary<Guid, RoomReference>
                    {
                        [roomId] = new RoomReference(roomId, "Room 10", 10, facilityId, true)
                    }
                    : new Dictionary<Guid, RoomReference>());

        public Task<IReadOnlyList<EnrolledMemberSummary>> GetEnrolledMembersAsync(
            Guid classId,
            CancellationToken cancellationToken = default) =>
            _inner.GetEnrolledMembersAsync(classId, cancellationToken);
    }

    private sealed class NoOpSideEffectsWriter : IClassNotificationAndAuditWriter
    {
        public Task NotifyUsersAsync(IReadOnlyCollection<Guid> userIds, Guid? senderUserId, string title, string message, string type, string targetType, Guid targetId, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task NotifyRoleAsync(string roleName, Guid? senderUserId, string title, string message, string type, string targetType, Guid targetId, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task WriteAuditAsync(Guid? actorUserId, string action, Guid entityId, object? oldValue, object? newValue, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }
}
