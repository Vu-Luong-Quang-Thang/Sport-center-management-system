using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Bookings;
using SmartGym.Application.Classes;
using SmartGym.Domain.Bookings;
using SmartGym.Domain.Constants;
using SmartGym.Infrastructure.Bookings;
using SmartGym.Infrastructure.Classes;
using SmartGym.Infrastructure.Persistence;
using SmartGym.Tests.Bookings;
using Testcontainers.PostgreSql;

namespace SmartGym.Tests.Classes;

public sealed class ClassSchedulingRepositoryPostgresTests : IAsyncLifetime
{
    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:16-alpine")
        .WithDatabase("smartgym_tests")
        .WithUsername("smartgym")
        .WithPassword("smartgym_tests")
        .Build();

    public async Task InitializeAsync()
    {
        await _postgres.StartAsync();
        await using var connection = new NpgsqlConnection(_postgres.GetConnectionString());
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = """
            CREATE TABLE roles (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                name varchar(100) NOT NULL UNIQUE,
                description text NULL
            );

            CREATE TABLE users (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                role_id uuid NULL REFERENCES roles(id),
                full_name text NOT NULL,
                phone_number varchar(50) NULL,
                email varchar(255) NULL UNIQUE,
                password_hash text NULL,
                avatar_url text NULL,
                date_of_birth date NULL,
                gender varchar(30) NULL,
                emergency_contact text NULL,
                status boolean NOT NULL DEFAULT TRUE,
                created_at timestamptz NOT NULL DEFAULT now(),
                member_code varchar(50) NULL UNIQUE,
                training_goal text NULL,
                training_level varchar(50) NULL,
                address text NULL
            );

            CREATE TABLE facilities (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                name varchar(200) NOT NULL,
                address text NULL,
                hotline varchar(50) NULL,
                image_url text NULL,
                status boolean NOT NULL DEFAULT TRUE
            );

            CREATE TABLE coaches (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id uuid NULL UNIQUE REFERENCES users(id),
                facility_id uuid NULL REFERENCES facilities(id) ON DELETE SET NULL,
                specialty text NULL,
                bio text NULL,
                experience_years integer NULL DEFAULT 0,
                rating numeric NULL DEFAULT 0,
                status boolean NOT NULL DEFAULT TRUE
            );

            CREATE TABLE sports (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                name varchar(200) NOT NULL,
                description text NULL,
                image_url text NULL,
                status boolean NOT NULL DEFAULT TRUE,
                supports_private_class boolean NOT NULL DEFAULT FALSE,
                requires_private_class boolean NOT NULL DEFAULT FALSE
            );

            CREATE TABLE coach_sports (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                coach_id uuid NOT NULL REFERENCES coaches(id) ON DELETE CASCADE,
                sport_id uuid NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
                CONSTRAINT uq_coach_sports_coach_sport UNIQUE (coach_id, sport_id)
            );

            CREATE TABLE facility_sports (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
                sport_id uuid NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
                status boolean NOT NULL DEFAULT TRUE,
                created_at timestamptz NOT NULL DEFAULT now(),
                CONSTRAINT uq_facility_sports_facility_sport UNIQUE (facility_id, sport_id)
            );

            CREATE TABLE rooms (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
                sport_id uuid NULL REFERENCES sports(id) ON DELETE SET NULL,
                name varchar(120) NOT NULL,
                max_capacity integer NOT NULL,
                room_type varchar(30) NOT NULL DEFAULT 'general',
                status boolean NOT NULL DEFAULT TRUE,
                created_at timestamptz NOT NULL DEFAULT now()
            );

            CREATE TABLE room_sports (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
                sport_id uuid NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
                CONSTRAINT uq_room_sports_room_sport UNIQUE (room_id, sport_id)
            );

            CREATE TABLE classes (
                id uuid PRIMARY KEY,
                sport_id uuid NULL,
                coach_id uuid NULL,
                facility_id uuid NULL,
                room_id uuid NULL,
                series_id uuid NULL,
                session_number integer NULL,
                class_type varchar(20) NOT NULL DEFAULT 'group',
                class_name varchar(200) NOT NULL,
                schedule_time timestamptz NOT NULL,
                duration_minutes integer NOT NULL,
                capacity integer NOT NULL,
                current_enrolled integer NOT NULL DEFAULT 0,
                status boolean NOT NULL DEFAULT TRUE,
                created_at timestamptz NOT NULL DEFAULT now(),
                level varchar(50) NULL,
                room varchar(100) NULL,
                approval_status varchar(50) NOT NULL DEFAULT 'approved'
            );

            CREATE TABLE class_bookings (
                id uuid PRIMARY KEY,
                user_id uuid NOT NULL,
                class_id uuid NOT NULL REFERENCES classes(id),
                subscription_id uuid NULL,
                status varchar(50) NOT NULL,
                created_at timestamptz NOT NULL DEFAULT now(),
                CONSTRAINT uq_class_bookings_user_class UNIQUE (user_id, class_id)
            );

            CREATE TABLE notifications (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id uuid NOT NULL,
                sender_id uuid NULL,
                title text NOT NULL,
                message text NOT NULL,
                type varchar(50) NOT NULL,
                target_type varchar(50) NOT NULL,
                target_id uuid NOT NULL,
                is_read boolean NOT NULL DEFAULT FALSE,
                created_at timestamptz NOT NULL DEFAULT now()
            );

            CREATE TABLE audit_logs (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                actor_id uuid NULL,
                action varchar(100) NOT NULL,
                entity_type varchar(100) NOT NULL,
                entity_id uuid NULL,
                old_value jsonb NULL,
                new_value jsonb NULL,
                ip_address varchar(64) NULL,
                created_at timestamptz NOT NULL DEFAULT now()
            );
            """;
        await command.ExecuteNonQueryAsync();
    }

    public Task DisposeAsync() => _postgres.DisposeAsync().AsTask();

    [DockerFact]
    public async Task ReferenceReaderAndSideEffects_WorkAgainstPostgreSqlSchema()
    {
        var ids = await SeedReferenceDataAsync();
        var groupClass = GroupClass.CreateScheduled(
            ids.YogaSportId,
            ids.CoachId,
            ids.FacilityId,
            "Morning Yoga PG",
            DateTimeOffset.UtcNow.AddDays(3),
            60,
            10,
            "approved",
            "Beginner",
            "Studio A",
            DateTimeOffset.UtcNow);
        var classId = groupClass.Id;
        await using (var db = CreateDbContext())
        {
            groupClass.ReserveSeat();
            db.Classes.Add(groupClass);
            await db.SaveChangesAsync();

            db.ClassBookings.AddRange(
                new ClassBooking(Guid.NewGuid(), ids.Member1UserId, classId, null, BookingStatus.Confirmed, DateTimeOffset.UtcNow.AddMinutes(-5)),
                new ClassBooking(Guid.NewGuid(), ids.Member2UserId, classId, null, BookingStatus.Waiting, DateTimeOffset.UtcNow.AddMinutes(-1)));
            await db.SaveChangesAsync();
        }

        await using (var db = CreateDbContext())
        {
            var reader = new SchedulingReferenceReader(db);
            var sport = await reader.GetSportAsync(ids.YogaSportId);
            var facility = await reader.GetFacilityAsync(ids.FacilityId);
            var coachById = await reader.GetCoachAsync(ids.CoachId);
            var coachByUser = await reader.GetCoachByUserIdAsync(ids.CoachUserId);

            Assert.NotNull(sport);
            Assert.Equal("Yoga", sport.Name);
            Assert.NotNull(facility);
            Assert.Equal("Center A", facility.Name);
            Assert.NotNull(coachById);
            Assert.Equal("Coach An", coachById.FullName);
            Assert.NotNull(coachByUser);
            Assert.Equal(ids.CoachId, coachByUser.Id);

            Assert.True(await reader.HasCoachSportSpecializationAsync(ids.CoachId, ids.YogaSportId));
            Assert.False(await reader.HasCoachSportSpecializationAsync(ids.CoachId, ids.BoxingSportId));

            var sportNames = await reader.GetSportNamesAsync([ids.YogaSportId, ids.BoxingSportId]);
            Assert.Equal(2, sportNames.Count);
            Assert.Equal("Yoga", sportNames[ids.YogaSportId]);
            Assert.Equal("Boxing", sportNames[ids.BoxingSportId]);

            var facilityNames = await reader.GetFacilityNamesAsync([ids.FacilityId]);
            Assert.Equal("Center A", facilityNames[ids.FacilityId]);

            var coachNames = await reader.GetCoachNamesAsync([ids.CoachId]);
            Assert.Equal("Coach An", coachNames[ids.CoachId]);

            var enrolled = await reader.GetEnrolledMembersAsync(classId);
            Assert.Equal(2, enrolled.Count);
            Assert.Equal(ids.Member1UserId, enrolled[0].UserId);
            Assert.Equal("MB-PG-01", enrolled[0].MemberCode);
            Assert.Equal("confirmed", enrolled[0].BookingStatus);
            Assert.Equal(ids.Member2UserId, enrolled[1].UserId);
            Assert.Equal("waiting", enrolled[1].BookingStatus);

            var writer = new ClassNotificationAndAuditWriter(db, NullLogger<ClassNotificationAndAuditWriter>.Instance);
            await writer.WriteAuditAsync(
                ids.ManagerUserId,
                "class.created",
                classId,
                null,
                new { count = 1, approvalStatus = "approved" });
            await writer.NotifyUsersAsync(
                [ids.Member1UserId, ids.Member1UserId, ids.Member2UserId],
                ids.ManagerUserId,
                "Thông báo lớp",
                "Lịch tập mới",
                "class_event",
                "class",
                classId);
            await writer.NotifyRoleAsync(
                RoleNames.CenterManager,
                ids.CoachUserId,
                "Đề xuất mới",
                "Có đề xuất lớp mới",
                "class_event",
                "class",
                classId);
        }

        await using var verifyDb = CreateDbContext();
        var audit = await verifyDb.AuditLogs.SingleAsync(x => x.EntityId == classId);
        Assert.Equal("class", audit.EntityType);
        Assert.Equal("class.created", audit.Action);
        Assert.Equal(ids.ManagerUserId, audit.ActorId);

        await using var conn = new NpgsqlConnection(_postgres.GetConnectionString());
        await conn.OpenAsync();
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT COUNT(*) FROM public.notifications WHERE target_id = @targetId;";
        cmd.Parameters.AddWithValue("@targetId", classId);
        var notificationCount = Convert.ToInt32(await cmd.ExecuteScalarAsync());
        Assert.Equal(3, notificationCount);
    }

    [DockerFact]
    public async Task ConcurrentCancelClassAndBookAsync_PreventsOrphanedConfirmedBookings()
    {
        var ids = await SeedReferenceDataAsync();
        var bookingMembers = Enumerable.Range(0, 4).Select(_ => Guid.NewGuid()).ToArray();

        var seedClass = GroupClass.CreateScheduled(
            ids.YogaSportId,
            ids.CoachId,
            ids.FacilityId,
            "Concurrency Race Class",
            DateTimeOffset.UtcNow.AddDays(4),
            60,
            10,
            "approved",
            "All Levels",
            "Studio R",
            DateTimeOffset.UtcNow);
        var classId = seedClass.Id;

        await using (var seedDb = CreateDbContext())
        {
            seedDb.Classes.Add(seedClass);
            await seedDb.SaveChangesAsync();
        }

        var start = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        var cancelTask = Task.Run(async () =>
        {
            await start.Task;
            await using var db = CreateDbContext();
            var service = new ClassService(
                new ClassSchedulingRepository(db),
                new SchedulingReferenceReader(db),
                new ClassNotificationAndAuditWriter(db, NullLogger<ClassNotificationAndAuditWriter>.Instance),
                new FixedCurrentUserService(ids.ManagerUserId, RoleNames.CenterManager),
                new ClassSchedulePolicy(),
                TimeProvider.System);
            return await service.CancelClassAsync(classId);
        });

        var bookingTasks = bookingMembers.Select(async memberId =>
        {
            await start.Task;
            await using var db = CreateDbContext();
            return await new ClassBookingRepository(db, new AlwaysActiveMembershipAccessReader())
                .BookAsync(memberId, classId, subscriptionId: null, CancellationToken.None);
        }).ToArray();

        start.SetResult();
        var cancelResult = await cancelTask;
        var bookingResults = await Task.WhenAll(bookingTasks);

        Assert.False(cancelResult.Status);

        await using var verifyDb = CreateDbContext();
        var reloadedClass = await verifyDb.Classes.SingleAsync(x => x.Id == classId);
        Assert.False(reloadedClass.Status);
        Assert.Equal(0, reloadedClass.CurrentEnrolled);

        var activeRemaining = await verifyDb.ClassBookings.CountAsync(
            x => x.ClassId == classId &&
                 (x.Status == BookingStatus.Pending ||
                  x.Status == BookingStatus.Confirmed ||
                  x.Status == BookingStatus.Waiting));
        Assert.Equal(0, activeRemaining);

        var totalClassCancelled = await verifyDb.ClassBookings.CountAsync(
            x => x.ClassId == classId && x.Status == BookingStatus.ClassCancelled);
        Assert.Equal(cancelResult.AffectedBookings, totalClassCancelled);

        var confirmedBeforeCancel = bookingResults.Count(x => x.Outcome == BookingOutcome.Confirmed);
        Assert.Equal(confirmedBeforeCancel, totalClassCancelled);
    }

    private SmartGymDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseNpgsql(_postgres.GetConnectionString())
            .Options;
        return new SmartGymDbContext(options);
    }

    private async Task<SeedIds> SeedReferenceDataAsync()
    {
        var managerRoleId = Guid.NewGuid();
        var coachRoleId = Guid.NewGuid();
        var memberRoleId = Guid.NewGuid();
        var managerUserId = Guid.NewGuid();
        var coachUserId = Guid.NewGuid();
        var member1UserId = Guid.NewGuid();
        var member2UserId = Guid.NewGuid();
        var coachId = Guid.NewGuid();
        var yogaSportId = Guid.NewGuid();
        var boxingSportId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();

        await using var conn = new NpgsqlConnection(_postgres.GetConnectionString());
        await conn.OpenAsync();
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO roles (id, name) VALUES
                (@managerRoleId, 'center_manager'),
                (@coachRoleId, 'coach'),
                (@memberRoleId, 'member');

            INSERT INTO users (id, role_id, full_name, email, status, member_code) VALUES
                (@managerUserId, @managerRoleId, 'Manager PG', 'manager.pg@smartgym.com', TRUE, NULL),
                (@coachUserId, @coachRoleId, 'Coach An', 'coach.pg@smartgym.com', TRUE, NULL),
                (@member1UserId, @memberRoleId, 'Hoc Vien 1', 'm1.pg@smartgym.com', TRUE, 'MB-PG-01'),
                (@member2UserId, @memberRoleId, 'Hoc Vien 2', 'm2.pg@smartgym.com', TRUE, 'MB-PG-02');

            INSERT INTO facilities (id, name, address, status) VALUES
                (@facilityId, 'Center A', '123 Nguyen Hue, Q1', TRUE);

            INSERT INTO coaches (id, user_id, facility_id, specialty, status) VALUES
                (@coachId, @coachUserId, @facilityId, 'Yoga', TRUE);

            INSERT INTO sports (id, name, status) VALUES
                (@yogaSportId, 'Yoga', TRUE),
                (@boxingSportId, 'Boxing', TRUE);

            INSERT INTO facility_sports (facility_id, sport_id, status) VALUES
                (@facilityId, @yogaSportId, TRUE);

            INSERT INTO coach_sports (coach_id, sport_id) VALUES
                (@coachId, @yogaSportId);
            """;

        cmd.Parameters.AddWithValue("@managerRoleId", managerRoleId);
        cmd.Parameters.AddWithValue("@coachRoleId", coachRoleId);
        cmd.Parameters.AddWithValue("@memberRoleId", memberRoleId);
        cmd.Parameters.AddWithValue("@managerUserId", managerUserId);
        cmd.Parameters.AddWithValue("@coachUserId", coachUserId);
        cmd.Parameters.AddWithValue("@member1UserId", member1UserId);
        cmd.Parameters.AddWithValue("@member2UserId", member2UserId);
        cmd.Parameters.AddWithValue("@coachId", coachId);
        cmd.Parameters.AddWithValue("@yogaSportId", yogaSportId);
        cmd.Parameters.AddWithValue("@boxingSportId", boxingSportId);
        cmd.Parameters.AddWithValue("@facilityId", facilityId);
        await cmd.ExecuteNonQueryAsync();

        return new SeedIds(managerUserId, coachUserId, coachId, member1UserId, member2UserId, yogaSportId, boxingSportId, facilityId);
    }

    private sealed record SeedIds(
        Guid ManagerUserId,
        Guid CoachUserId,
        Guid CoachId,
        Guid Member1UserId,
        Guid Member2UserId,
        Guid YogaSportId,
        Guid BoxingSportId,
        Guid FacilityId);

    private sealed class FixedCurrentUserService(Guid userId, string role) : ICurrentUserService
    {
        public Guid? UserId { get; } = userId;
        public string? Email => "manager.pg@smartgym.com";
        public string? Role { get; } = role;
        public bool IsAuthenticated => true;
    }

    private sealed class AlwaysActiveMembershipAccessReader : IMembershipAccessReader
    {
        public Task<bool> HasActiveAccessAsync(
            Guid memberId,
            Guid sportId,
            Guid? subscriptionId,
            CancellationToken cancellationToken) => Task.FromResult(true);
    }
}
