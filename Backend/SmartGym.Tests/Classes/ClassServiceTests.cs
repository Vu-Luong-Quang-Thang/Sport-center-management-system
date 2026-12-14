using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Classes;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Bookings;
using SmartGym.Domain.Constants;
using SmartGym.Infrastructure.Classes;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Classes;

public sealed class ClassServiceTests
{
    private static readonly DateTimeOffset FixedNowUtc = new(2027, 1, 1, 0, 0, 0, TimeSpan.Zero);

    [Fact]
    public void DbContext_MapsAll14ColumnsOfPublicClasses()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"classes-schema-{Guid.NewGuid()}")
            .Options;

        using var db = new SmartGymDbContext(options);
        var entity = db.Model.FindEntityType(typeof(GroupClass));

        Assert.NotNull(entity);
        Assert.Equal("classes", entity.GetTableName());
        Assert.Equal("id", entity.FindProperty(nameof(GroupClass.Id))?.GetColumnName());
        Assert.Equal("sport_id", entity.FindProperty(nameof(GroupClass.SportId))?.GetColumnName());
        Assert.Equal("coach_id", entity.FindProperty(nameof(GroupClass.CoachId))?.GetColumnName());
        Assert.Equal("facility_id", entity.FindProperty(nameof(GroupClass.FacilityId))?.GetColumnName());
        Assert.Equal("class_name", entity.FindProperty(nameof(GroupClass.ClassName))?.GetColumnName());
        Assert.Equal("schedule_time", entity.FindProperty(nameof(GroupClass.ScheduleTime))?.GetColumnName());
        Assert.Equal("duration_minutes", entity.FindProperty(nameof(GroupClass.DurationMinutes))?.GetColumnName());
        Assert.Equal("capacity", entity.FindProperty(nameof(GroupClass.Capacity))?.GetColumnName());
        Assert.Equal("current_enrolled", entity.FindProperty(nameof(GroupClass.CurrentEnrolled))?.GetColumnName());
        Assert.Equal("status", entity.FindProperty(nameof(GroupClass.Status))?.GetColumnName());
        Assert.Equal("created_at", entity.FindProperty(nameof(GroupClass.CreatedAt))?.GetColumnName());
        Assert.Equal("level", entity.FindProperty(nameof(GroupClass.Level))?.GetColumnName());
        Assert.Equal("room", entity.FindProperty(nameof(GroupClass.Room))?.GetColumnName());
        Assert.Equal("approval_status", entity.FindProperty(nameof(GroupClass.ApprovalStatus))?.GetColumnName());
    }

    [Fact]
    public async Task CreateClassesAsync_Recurring_PersistsUtcSessionsMatchingPreview()
    {
        var fixture = CreateFixture(RoleNames.CenterManager);
        var previewRequest = new SchedulePreviewRequest
        {
            ScheduleType = "RECURRING",
            StartDate = new DateOnly(2027, 1, 4),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            DaysOfWeek = [DayOfWeek.Monday, DayOfWeek.Wednesday],
            EndMode = "BY_WEEKS",
            Weeks = 2
        };

        var preview = fixture.Service.PreviewSchedule(previewRequest);
        var created = await fixture.Service.CreateClassesAsync(new CreateClassRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.Coach1Id,
            ClassName = "Morning Yoga",
            ScheduleType = "RECURRING",
            StartDate = previewRequest.StartDate,
            StartTime = previewRequest.StartTime,
            DurationMinutes = previewRequest.DurationMinutes,
            Capacity = 20,
            Level = "Beginner",
            Room = "Studio A",
            DaysOfWeek = previewRequest.DaysOfWeek,
            EndMode = previewRequest.EndMode,
            Weeks = previewRequest.Weeks
        });

        Assert.Equal(preview.TotalSessions, created.Count);
        for (var i = 0; i < created.Count; i++)
        {
            Assert.Equal(TimeSpan.Zero, created[i].ScheduleTime.Offset);
            Assert.Equal(preview.Sessions[i].StartAt.ToUniversalTime(), created[i].ScheduleTime);
            Assert.Equal("approved", created[i].ApprovalStatus);
            Assert.Equal("Studio A", created[i].Room);
            Assert.Equal("Beginner", created[i].Level);
        }

        Assert.Contains(fixture.SideEffects.Audits, a => a.Action == "class.created");
        Assert.Contains(fixture.SideEffects.Notifications, n => n.UserId == fixture.Coach1UserId);
    }

    [Fact]
    public async Task GetAvailableClassesAsync_UsesRoomCapacityForAvailableSpots()
    {
        var fixture = CreateFixture(RoleNames.Member);
        var roomId = Guid.NewGuid();
        var groupClass = GroupClass.CreateScheduled(
            fixture.YogaSportId,
            fixture.Coach1Id,
            fixture.FacilityId,
            "Room limited class",
            FixedNowUtc.AddDays(3),
            60,
            20,
            "approved",
            room: "Studio nhỏ",
            roomId: roomId);
        for (var i = 0; i < 10; i++)
            groupClass.ReserveSeat();

        fixture.ReferenceReader.Rooms[roomId] = new RoomReference(roomId, "Studio nhỏ", 10);
        fixture.Db.Classes.Add(groupClass);
        await fixture.Db.SaveChangesAsync();

        var row = Assert.Single(await fixture.Service.GetAvailableClassesAsync(new ClassQueryFilter()));

        Assert.Equal(20, row.ConfiguredCapacity);
        Assert.Equal(10, row.Capacity);
        Assert.Equal(10, row.EffectiveCapacity);
        Assert.Equal(0, row.AvailableSpots);
    }

    [Fact]
    public async Task CreateClassesAsync_RejectsCoachWithoutSportSpecialization()
    {
        var fixture = CreateFixture(RoleNames.CenterManager);

        await Assert.ThrowsAsync<ValidationException>(() => fixture.Service.CreateClassesAsync(new CreateClassRequest
        {
            SportId = fixture.BoxingSportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.Coach1Id,
            ClassName = "Boxing Basics",
            StartDate = new DateOnly(2027, 1, 5),
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 15,
            Room = "Ring 1"
        }));
    }

    [Fact]
    public async Task CreateClassesAsync_RejectsInactiveSportOrFacilityOrCoach()
    {
        var fixture = CreateFixture(RoleNames.CenterManager);

        await Assert.ThrowsAsync<ConflictException>(() => fixture.Service.CreateClassesAsync(new CreateClassRequest
        {
            SportId = fixture.InactiveSportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.Coach1Id,
            ClassName = "Inactive Sport Class",
            StartDate = new DateOnly(2027, 1, 5),
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 15
        }));

        await Assert.ThrowsAsync<ConflictException>(() => fixture.Service.CreateClassesAsync(new CreateClassRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.InactiveFacilityId,
            CoachId = fixture.Coach1Id,
            ClassName = "Inactive Facility Class",
            StartDate = new DateOnly(2027, 1, 5),
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 15
        }));

        await Assert.ThrowsAsync<ConflictException>(() => fixture.Service.CreateClassesAsync(new CreateClassRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.InactiveCoachId,
            ClassName = "Inactive Coach Class",
            StartDate = new DateOnly(2027, 1, 5),
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 15
        }));
    }

    [Fact]
    public async Task CreateClassesAsync_EnforcesCoachAndRoomConflicts_WhileAllowingDistinctRooms()
    {
        var fixture = CreateFixture(RoleNames.CenterManager);

        await fixture.Service.CreateClassesAsync(new CreateClassRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.Coach1Id,
            ClassName = "Yoga 08:00",
            StartDate = new DateOnly(2027, 1, 5),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 90,
            Capacity = 20,
            Room = "Studio A"
        });

        await Assert.ThrowsAsync<ConflictException>(() => fixture.Service.CreateClassesAsync(new CreateClassRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.Coach2Id,
            ClassName = "Overlap Same Room",
            StartDate = new DateOnly(2027, 1, 5),
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 20,
            Room = "studio a"
        }));

        await Assert.ThrowsAsync<ConflictException>(() => fixture.Service.CreateClassesAsync(new CreateClassRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.Coach1Id,
            ClassName = "Overlap Same Coach",
            StartDate = new DateOnly(2027, 1, 5),
            StartTime = new TimeOnly(8, 30),
            DurationMinutes = 60,
            Capacity = 20,
            Room = "Studio B"
        }));

        var parallel = await fixture.Service.CreateClassesAsync(new CreateClassRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.Coach2Id,
            ClassName = "Yoga Studio B",
            StartDate = new DateOnly(2027, 1, 5),
            StartTime = new TimeOnly(8, 30),
            DurationMinutes = 60,
            Capacity = 15,
            Room = "Studio B"
        });

        Assert.Single(parallel);
    }

    [Fact]
    public async Task ProposalAndApprovalWorkflow_RechecksConflictsInTransaction_AndRejectRequiresReason()
    {
        var fixture = CreateFixture(RoleNames.Coach, userId: Guid.NewGuid());
        fixture.RegisterCoachUser(fixture.CurrentUser.UserId!.Value, fixture.Coach1Id);

        var proposal1 = (await fixture.Service.ProposeClassesAsync(new CreateClassProposalRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            ClassName = "Coach 1 Proposal",
            StartDate = new DateOnly(2027, 1, 6),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            Capacity = 18,
            Room = "Studio A"
        })).Single();
        Assert.Equal("pending", proposal1.ApprovalStatus);

        var coach2UserId = Guid.NewGuid();
        fixture.RegisterCoachUser(coach2UserId, fixture.Coach2Id);
        fixture.CurrentUser.Set(coach2UserId, RoleNames.Coach);
        var proposal2 = (await fixture.Service.ProposeClassesAsync(new CreateClassProposalRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            ClassName = "Coach 2 Proposal",
            StartDate = new DateOnly(2027, 1, 6),
            StartTime = new TimeOnly(8, 30),
            DurationMinutes = 60,
            Capacity = 18,
            Room = "Studio A"
        })).Single();
        Assert.Equal("pending", proposal2.ApprovalStatus);

        fixture.CurrentUser.Set(Guid.NewGuid(), RoleNames.CenterManager);
        var approved = await fixture.Service.ApproveClassAsync(proposal1.Id);
        Assert.Equal("approved", approved.ApprovalStatus);

        await Assert.ThrowsAsync<ConflictException>(() => fixture.Service.ApproveClassAsync(proposal2.Id));

        await Assert.ThrowsAsync<ValidationException>(() =>
            fixture.Service.RejectClassAsync(proposal2.Id, new RejectClassProposalRequest("   ")));

        var rejected = await fixture.Service.RejectClassAsync(
            proposal2.Id,
            new RejectClassProposalRequest("Phòng đã trùng lịch lớp khác."));
        Assert.Equal("rejected", rejected.ApprovalStatus);
        Assert.False(rejected.Status);
        Assert.Contains(fixture.SideEffects.Notifications, n => n.UserId == coach2UserId && n.Message.Contains("Phòng đã trùng"));
    }

    [Fact]
    public async Task WithdrawProposalAsync_EnforcesOwnershipAndPendingStatus()
    {
        var fixture = CreateFixture(RoleNames.Coach, userId: Guid.NewGuid());
        var coach1UserId = fixture.CurrentUser.UserId!.Value;
        fixture.RegisterCoachUser(coach1UserId, fixture.Coach1Id);

        var proposal = (await fixture.Service.ProposeClassesAsync(new CreateClassProposalRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            ClassName = "Withdraw Me",
            StartDate = new DateOnly(2027, 1, 7),
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 15,
            Room = "Studio A"
        })).Single();

        var coach2UserId = Guid.NewGuid();
        fixture.RegisterCoachUser(coach2UserId, fixture.Coach2Id);
        fixture.CurrentUser.Set(coach2UserId, RoleNames.Coach);
        await Assert.ThrowsAsync<ForbiddenException>(() => fixture.Service.WithdrawProposalAsync(proposal.Id));

        fixture.CurrentUser.Set(coach1UserId, RoleNames.Coach);
        var withdrawn = await fixture.Service.WithdrawProposalAsync(proposal.Id);
        Assert.Equal("withdrawn", withdrawn.ApprovalStatus);
        Assert.Null(await fixture.Db.Classes.SingleOrDefaultAsync(c => c.Id == proposal.Id));
    }

    [Fact]
    public async Task UpdateAndCancelClass_ValidatesCapacity_UpdatesBookings_AndNotifiesAffectedUsers()
    {
        var fixture = CreateFixture(RoleNames.CenterManager);
        var created = (await fixture.Service.CreateClassesAsync(new CreateClassRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            CoachId = fixture.Coach1Id,
            ClassName = "Evening Yoga",
            StartDate = new DateOnly(2027, 1, 8),
            StartTime = new TimeOnly(18, 0),
            DurationMinutes = 60,
            Capacity = 10,
            Room = "Studio A"
        })).Single();

        var member1 = Guid.NewGuid();
        var member2 = Guid.NewGuid();
        var member3 = Guid.NewGuid();
        var cancelledMember = Guid.NewGuid();
        var tracked = await fixture.Db.Classes.SingleAsync(c => c.Id == created.Id);
        tracked.ReserveSeat();
        tracked.ReserveSeat();
        fixture.Db.ClassBookings.AddRange(
            new ClassBooking(Guid.NewGuid(), member1, created.Id, null, BookingStatus.Confirmed, FixedNowUtc),
            new ClassBooking(Guid.NewGuid(), member2, created.Id, null, BookingStatus.Confirmed, FixedNowUtc),
            new ClassBooking(Guid.NewGuid(), member3, created.Id, null, BookingStatus.Waiting, FixedNowUtc),
            new ClassBooking(Guid.NewGuid(), cancelledMember, created.Id, null, BookingStatus.Cancelled, FixedNowUtc));
        await fixture.Db.SaveChangesAsync();

        await Assert.ThrowsAsync<ConflictException>(() => fixture.Service.UpdateClassAsync(
            created.Id,
            new UpdateClassRequest
            {
                SportId = fixture.YogaSportId,
                FacilityId = fixture.FacilityId,
                CoachId = fixture.Coach1Id,
                ClassName = "Evening Yoga",
                ScheduleTime = created.ScheduleTime,
                DurationMinutes = 60,
                Capacity = 1,
                Room = "Studio A"
            }));

        var newStartUtc = new DateTimeOffset(2027, 1, 8, 12, 0, 0, TimeSpan.Zero);
        var updated = await fixture.Service.UpdateClassAsync(
            created.Id,
            new UpdateClassRequest
            {
                SportId = fixture.YogaSportId,
                FacilityId = fixture.FacilityId,
                CoachId = fixture.Coach2Id,
                ClassName = "Evening Yoga Plus",
                ScheduleTime = newStartUtc,
                DurationMinutes = 75,
                Capacity = 12,
                Level = "Intermediate",
                Room = "Studio B",
                Reason = "Đổi phòng rộng hơn"
            });

        Assert.Equal("Evening Yoga Plus", updated.ClassName);
        Assert.Equal(newStartUtc, updated.ScheduleTime);
        Assert.Equal("Studio B", updated.Room);
        Assert.Equal("Intermediate", updated.Level);
        Assert.Contains(fixture.SideEffects.Notifications, n => n.UserId == member1 && n.Message.Contains("Đổi phòng rộng hơn") && n.Message.Contains("19:00 ngày 08/01/2027"));
        Assert.Contains(fixture.SideEffects.Notifications, n => n.UserId == member2);
        Assert.Contains(fixture.SideEffects.Notifications, n => n.UserId == member3);

        var cancelResult = await fixture.Service.CancelClassAsync(created.Id);
        Assert.False(cancelResult.Status);
        Assert.Equal(3, cancelResult.AffectedBookings);

        var reloadedClass = await fixture.Db.Classes.SingleAsync(c => c.Id == created.Id);
        Assert.False(reloadedClass.Status);
        Assert.Equal(0, reloadedClass.CurrentEnrolled);

        var bookings = await fixture.Db.ClassBookings.Where(b => b.ClassId == created.Id).ToListAsync();
        Assert.Equal(BookingStatus.ClassCancelled, bookings.Single(b => b.UserId == member1).Status);
        Assert.Equal(BookingStatus.ClassCancelled, bookings.Single(b => b.UserId == member2).Status);
        Assert.Equal(BookingStatus.ClassCancelled, bookings.Single(b => b.UserId == member3).Status);
        Assert.Equal(BookingStatus.Cancelled, bookings.Single(b => b.UserId == cancelledMember).Status);

        // Pending proposals cannot be edited directly via UpdateClassAsync
        fixture.RegisterCoachUser(fixture.Coach1UserId, fixture.Coach1Id);
        fixture.CurrentUser.Set(fixture.Coach1UserId, RoleNames.Coach);
        var pendingProposal = (await fixture.Service.ProposeClassesAsync(new CreateClassProposalRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            ClassName = "Pending Proposal",
            StartDate = new DateOnly(2027, 1, 10),
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 10,
            Room = "Studio C"
        })).Single();

        fixture.CurrentUser.Set(Guid.NewGuid(), RoleNames.CenterManager);
        await Assert.ThrowsAsync<ConflictException>(() => fixture.Service.UpdateClassAsync(
            pendingProposal.Id,
            new UpdateClassRequest
            {
                SportId = fixture.YogaSportId,
                FacilityId = fixture.FacilityId,
                CoachId = fixture.Coach1Id,
                ClassName = "Pending Proposal Edited",
                ScheduleTime = pendingProposal.ScheduleTime,
                DurationMinutes = 60,
                Capacity = 10,
                Room = "Studio C"
            }));

        // Past / already-started approved classes cannot be updated or cancelled
        var pastClass = GroupClass.CreateScheduled(
            fixture.YogaSportId,
            fixture.Coach1Id,
            fixture.FacilityId,
            "Past Yoga",
            FixedNowUtc.AddHours(-1),
            60,
            10,
            "approved",
            "All Levels",
            "Studio D",
            FixedNowUtc.AddDays(-2));
        fixture.Db.Classes.Add(pastClass);
        await fixture.Db.SaveChangesAsync();

        await Assert.ThrowsAsync<ConflictException>(() => fixture.Service.UpdateClassAsync(
            pastClass.Id,
            new UpdateClassRequest
            {
                SportId = fixture.YogaSportId,
                FacilityId = fixture.FacilityId,
                CoachId = fixture.Coach1Id,
                ClassName = "Past Yoga Updated",
                ScheduleTime = FixedNowUtc.AddDays(2),
                DurationMinutes = 60,
                Capacity = 10,
                Room = "Studio D"
            }));

        await Assert.ThrowsAsync<ConflictException>(() => fixture.Service.CancelClassAsync(pastClass.Id));
    }

    [Fact]
    public void PreviewSchedule_AllowsShortNoticeForManager_AndEnforces24HoursForCoach()
    {
        var fixture = CreateFixture(RoleNames.CenterManager);
        var shortNoticeRequest = new SchedulePreviewRequest
        {
            ScheduleType = "ONE_TIME",
            StartDate = new DateOnly(2027, 1, 1),
            StartTime = new TimeOnly(10, 0), // 03:00 UTC -> 3h after FixedNowUtc (< 24h)
            DurationMinutes = 60
        };

        var managerPreview = fixture.Service.PreviewSchedule(shortNoticeRequest);
        Assert.True(managerPreview.IsValid);
        Assert.Single(managerPreview.Sessions);
        Assert.Empty(managerPreview.Errors);

        fixture.CurrentUser.Set(fixture.Coach1UserId, RoleNames.Coach);
        var coachShortPreview = fixture.Service.PreviewSchedule(shortNoticeRequest);
        Assert.False(coachShortPreview.IsValid);
        Assert.NotEmpty(coachShortPreview.Errors);

        var coachValidPreview = fixture.Service.PreviewSchedule(shortNoticeRequest with
        {
            StartDate = new DateOnly(2027, 1, 2),
            StartTime = new TimeOnly(8, 0) // 01:00 UTC -> 25h after FixedNowUtc (>= 24h)
        });
        Assert.True(coachValidPreview.IsValid);
        Assert.Single(coachValidPreview.Sessions);
    }

    [Fact]
    public async Task GetClassDetailAsync_EnforcesCoachRosterAndProposalVisibility()
    {
        var fixture = CreateFixture(RoleNames.Coach, Guid.NewGuid());
        var coach1UserId = fixture.CurrentUser.UserId!.Value;
        fixture.RegisterCoachUser(coach1UserId, fixture.Coach1Id);
        var coach2UserId = Guid.NewGuid();
        fixture.RegisterCoachUser(coach2UserId, fixture.Coach2Id);

        var proposal = (await fixture.Service.ProposeClassesAsync(new CreateClassProposalRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            ClassName = "Coach1 Proposal",
            StartDate = new DateOnly(2027, 1, 12),
            StartTime = new TimeOnly(9, 0),
            DurationMinutes = 60,
            Capacity = 15,
            Room = "Studio A"
        })).Single();

        fixture.ReferenceReader.EnrolledMembersByClass[proposal.Id] =
        [
            new EnrolledMemberSummary(Guid.NewGuid(), "Hoc Vien A", "MB-01", "confirmed")
        ];

        // Another coach cannot see Coach1's pending proposal
        fixture.CurrentUser.Set(coach2UserId, RoleNames.Coach);
        Assert.Null(await fixture.Service.GetClassDetailAsync(proposal.Id));

        // Owning coach can see their pending proposal
        fixture.CurrentUser.Set(coach1UserId, RoleNames.Coach);
        var ownerPendingDetail = await fixture.Service.GetClassDetailAsync(proposal.Id);
        Assert.NotNull(ownerPendingDetail);

        // Manager approves proposal
        fixture.CurrentUser.Set(Guid.NewGuid(), RoleNames.CenterManager);
        await fixture.Service.ApproveClassAsync(proposal.Id);

        // Unassigned coach can view approved class info but NOT EnrolledMembers
        fixture.CurrentUser.Set(coach2UserId, RoleNames.Coach);
        var coach2Detail = await fixture.Service.GetClassDetailAsync(proposal.Id);
        Assert.NotNull(coach2Detail);
        Assert.Empty(coach2Detail.EnrolledMembers);

        // Assigned coach, Receptionist, and CenterManager can view EnrolledMembers
        fixture.CurrentUser.Set(coach1UserId, RoleNames.Coach);
        Assert.Single((await fixture.Service.GetClassDetailAsync(proposal.Id))!.EnrolledMembers);

        fixture.CurrentUser.Set(Guid.NewGuid(), RoleNames.Receptionist);
        Assert.Single((await fixture.Service.GetClassDetailAsync(proposal.Id))!.EnrolledMembers);

        fixture.CurrentUser.Set(Guid.NewGuid(), RoleNames.CenterManager);
        Assert.Single((await fixture.Service.GetClassDetailAsync(proposal.Id))!.EnrolledMembers);
    }

    [Fact]
    public async Task GetMyProposalsAsync_FiltersByApprovalStatus()
    {
        var fixture = CreateFixture(RoleNames.Coach, Guid.NewGuid());
        var coachUserId = fixture.CurrentUser.UserId!.Value;
        fixture.RegisterCoachUser(coachUserId, fixture.Coach1Id);

        var proposal1 = (await fixture.Service.ProposeClassesAsync(new CreateClassProposalRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            ClassName = "Proposal 1",
            StartDate = new DateOnly(2027, 1, 14),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            Capacity = 15,
            Room = "Studio A"
        })).Single();

        var proposal2 = (await fixture.Service.ProposeClassesAsync(new CreateClassProposalRequest
        {
            SportId = fixture.YogaSportId,
            FacilityId = fixture.FacilityId,
            ClassName = "Proposal 2",
            StartDate = new DateOnly(2027, 1, 15),
            StartTime = new TimeOnly(8, 0),
            DurationMinutes = 60,
            Capacity = 15,
            Room = "Studio A"
        })).Single();

        fixture.CurrentUser.Set(Guid.NewGuid(), RoleNames.CenterManager);
        await fixture.Service.ApproveClassAsync(proposal1.Id);

        fixture.CurrentUser.Set(coachUserId, RoleNames.Coach);
        var all = await fixture.Service.GetMyProposalsAsync();
        Assert.Equal(2, all.Count);

        var pending = await fixture.Service.GetMyProposalsAsync("pending");
        Assert.Single(pending);
        Assert.Equal(proposal2.Id, pending[0].Id);

        var approved = await fixture.Service.GetMyProposalsAsync("approved");
        Assert.Single(approved);
        Assert.Equal(proposal1.Id, approved[0].Id);
    }

    private static TestFixture CreateFixture(string role, Guid? userId = null) => new(role, userId ?? Guid.NewGuid());

    private sealed class TestFixture
    {
        public SmartGymDbContext Db { get; }
        public FakeCurrentUserService CurrentUser { get; }
        public FakeReferenceReader ReferenceReader { get; }
        public CapturingSideEffectsWriter SideEffects { get; }
        public ClassService Service { get; }

        public Guid YogaSportId { get; } = Guid.NewGuid();
        public Guid BoxingSportId { get; } = Guid.NewGuid();
        public Guid InactiveSportId { get; } = Guid.NewGuid();
        public Guid FacilityId { get; } = Guid.NewGuid();
        public Guid InactiveFacilityId { get; } = Guid.NewGuid();
        public Guid Coach1Id { get; } = Guid.NewGuid();
        public Guid Coach1UserId { get; } = Guid.NewGuid();
        public Guid Coach2Id { get; } = Guid.NewGuid();
        public Guid Coach2UserId { get; } = Guid.NewGuid();
        public Guid InactiveCoachId { get; } = Guid.NewGuid();

        public TestFixture(string initialRole, Guid initialUserId)
        {
            var options = new DbContextOptionsBuilder<SmartGymDbContext>()
                .UseInMemoryDatabase($"class-service-tests-{Guid.NewGuid()}")
                .Options;
            Db = new SmartGymDbContext(options);
            CurrentUser = new FakeCurrentUserService(initialUserId, initialRole);
            ReferenceReader = new FakeReferenceReader();
            SideEffects = new CapturingSideEffectsWriter();

            ReferenceReader.Sports[YogaSportId] = new SportReference(YogaSportId, "Yoga", true);
            ReferenceReader.Sports[BoxingSportId] = new SportReference(BoxingSportId, "Boxing", true);
            ReferenceReader.Sports[InactiveSportId] = new SportReference(InactiveSportId, "Old Sport", false);

            ReferenceReader.Facilities[FacilityId] = new FacilityReference(FacilityId, "Center A", true);
            ReferenceReader.Facilities[InactiveFacilityId] = new FacilityReference(InactiveFacilityId, "Closed Center", false);

            ReferenceReader.Coaches[Coach1Id] = new CoachReference(Coach1Id, Coach1UserId, "Coach An", true);
            ReferenceReader.Coaches[Coach2Id] = new CoachReference(Coach2Id, Coach2UserId, "Coach Binh", true);
            ReferenceReader.Coaches[InactiveCoachId] = new CoachReference(InactiveCoachId, Guid.NewGuid(), "Coach Inactive", false);

            ReferenceReader.Specializations.Add((Coach1Id, YogaSportId));
            ReferenceReader.Specializations.Add((Coach2Id, YogaSportId));
            ReferenceReader.Specializations.Add((Coach2Id, BoxingSportId));
            ReferenceReader.Specializations.Add((Coach1Id, InactiveSportId));
            ReferenceReader.Specializations.Add((InactiveCoachId, YogaSportId));

            Service = new ClassService(
                new ClassSchedulingRepository(Db),
                ReferenceReader,
                SideEffects,
                CurrentUser,
                new ClassSchedulePolicy(),
                new FixedTimeProvider(FixedNowUtc));
        }

        public void RegisterCoachUser(Guid userId, Guid coachId)
        {
            var current = ReferenceReader.Coaches[coachId];
            ReferenceReader.Coaches[coachId] = current with { UserId = userId };
        }
    }

    private sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }

    private sealed class FakeCurrentUserService(Guid userId, string role) : ICurrentUserService
    {
        public Guid? UserId { get; private set; } = userId;
        public string? Email => "test@smartgym.com";
        public string? Role { get; private set; } = role;
        public bool IsAuthenticated => UserId.HasValue;

        public void Set(Guid userId, string role)
        {
            UserId = userId;
            Role = role;
        }
    }

    private sealed class FakeReferenceReader : ISchedulingReferenceReader
    {
        public Dictionary<Guid, SportReference> Sports { get; } = [];
        public Dictionary<Guid, FacilityReference> Facilities { get; } = [];
        public Dictionary<Guid, CoachReference> Coaches { get; } = [];
        public Dictionary<Guid, RoomReference> Rooms { get; } = [];
        public HashSet<(Guid CoachId, Guid SportId)> Specializations { get; } = [];
        public Dictionary<Guid, IReadOnlyList<EnrolledMemberSummary>> EnrolledMembersByClass { get; } = [];

        public Task<SportReference?> GetSportAsync(Guid sportId, CancellationToken cancellationToken = default) =>
            Task.FromResult(Sports.GetValueOrDefault(sportId));

        public Task<FacilityReference?> GetFacilityAsync(Guid facilityId, CancellationToken cancellationToken = default) =>
            Task.FromResult(Facilities.GetValueOrDefault(facilityId));

        public Task<CoachReference?> GetCoachAsync(Guid coachId, CancellationToken cancellationToken = default) =>
            Task.FromResult(Coaches.GetValueOrDefault(coachId));

        public Task<CoachReference?> GetCoachByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) =>
            Task.FromResult(Coaches.Values.FirstOrDefault(c => c.UserId == userId));

        public Task<bool> HasCoachSportSpecializationAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default) =>
            Task.FromResult(Specializations.Contains((coachId, sportId)));

        public Task<IReadOnlyDictionary<Guid, string>> GetSportNamesAsync(
            IReadOnlyCollection<Guid> sportIds,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyDictionary<Guid, string>>(
                sportIds.Where(Sports.ContainsKey).ToDictionary(id => id, id => Sports[id].Name));

        public Task<IReadOnlyDictionary<Guid, string>> GetFacilityNamesAsync(
            IReadOnlyCollection<Guid> facilityIds,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyDictionary<Guid, string>>(
                facilityIds.Where(Facilities.ContainsKey).ToDictionary(id => id, id => Facilities[id].Name));

        public Task<IReadOnlyDictionary<Guid, string>> GetCoachNamesAsync(
            IReadOnlyCollection<Guid> coachIds,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyDictionary<Guid, string>>(
                coachIds.Where(Coaches.ContainsKey).ToDictionary(id => id, id => Coaches[id].FullName));

        public Task<IReadOnlyDictionary<Guid, RoomReference>> GetRoomsAsync(
            IReadOnlyCollection<Guid> roomIds,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyDictionary<Guid, RoomReference>>(
                roomIds.Where(Rooms.ContainsKey).ToDictionary(id => id, id => Rooms[id]));

        public Task<IReadOnlyList<EnrolledMemberSummary>> GetEnrolledMembersAsync(
            Guid classId,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(EnrolledMembersByClass.GetValueOrDefault(classId) ?? []);
    }

    private sealed class CapturingSideEffectsWriter : IClassNotificationAndAuditWriter
    {
        public List<(Guid UserId, string Title, string Message)> Notifications { get; } = [];
        public List<(string Action, Guid EntityId)> Audits { get; } = [];

        public Task NotifyUsersAsync(
            IReadOnlyCollection<Guid> userIds,
            Guid? senderUserId,
            string title,
            string message,
            string type,
            string targetType,
            Guid targetId,
            CancellationToken cancellationToken = default)
        {
            foreach (var userId in userIds)
                Notifications.Add((userId, title, message));
            return Task.CompletedTask;
        }

        public Task NotifyRoleAsync(
            string roleName,
            Guid? senderUserId,
            string title,
            string message,
            string type,
            string targetType,
            Guid targetId,
            CancellationToken cancellationToken = default) =>
            Task.CompletedTask;

        public Task WriteAuditAsync(
            Guid? actorUserId,
            string action,
            Guid entityId,
            object? oldValue,
            object? newValue,
            CancellationToken cancellationToken = default)
        {
            Audits.Add((action, entityId));
            return Task.CompletedTask;
        }
    }
}
