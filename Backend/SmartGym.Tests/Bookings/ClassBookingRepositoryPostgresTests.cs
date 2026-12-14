using Microsoft.EntityFrameworkCore;
using Npgsql;
using SmartGym.Application.Bookings;
using SmartGym.Domain.Bookings;
using SmartGym.Infrastructure.Bookings;
using SmartGym.Infrastructure.Persistence;
using Testcontainers.PostgreSql;

namespace SmartGym.Tests.Bookings;

public sealed class ClassBookingRepositoryPostgresTests : IAsyncLifetime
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
            CREATE TABLE rooms (
                id uuid PRIMARY KEY,
                max_capacity integer NOT NULL,
                status boolean NOT NULL DEFAULT TRUE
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

            CREATE INDEX ix_class_bookings_waitlist
                ON class_bookings (class_id, status, created_at);
            """;
        await command.ExecuteNonQueryAsync();
    }

    public Task DisposeAsync() => _postgres.DisposeAsync().AsTask();

    [DockerFact]
    public async Task ConcurrentBooking_RespectsCapacity_AndCancellationPromotesFirstWaitingMember()
    {
        var classId = Guid.NewGuid();
        var members = Enumerable.Range(0, 5).Select(_ => Guid.NewGuid()).ToArray();
        await SeedClassAsync(classId, capacity: 2);

        var start = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var bookingTasks = members.Select(async memberId =>
        {
            await start.Task;
            await using var db = CreateDbContext();
            return await new ClassBookingRepository(db, new AlwaysActiveMembershipAccessReader())
                .BookAsync(memberId, classId, subscriptionId: null, CancellationToken.None);
        }).ToArray();

        start.SetResult();
        var results = await Task.WhenAll(bookingTasks);

        Assert.Equal(2, results.Count(x => x.Outcome == BookingOutcome.Confirmed));
        Assert.Equal(3, results.Count(x => x.Outcome == BookingOutcome.Waitlisted));

        await using (var verificationDb = CreateDbContext())
        {
            var groupClass = await verificationDb.Classes.SingleAsync(x => x.Id == classId);
            var confirmedCount = await verificationDb.ClassBookings.CountAsync(
                x => x.ClassId == classId && x.Status == BookingStatus.Confirmed);
            Assert.Equal(2, groupClass.CurrentEnrolled);
            Assert.Equal(groupClass.Capacity, confirmedCount);
        }

        Guid firstWaitingMember;
        await using (var orderingDb = CreateDbContext())
        {
            firstWaitingMember = await orderingDb.ClassBookings
                .Where(x => x.ClassId == classId && x.Status == BookingStatus.Waiting)
                .OrderBy(x => x.CreatedAt)
                .ThenBy(x => x.Id)
                .Select(x => x.UserId)
                .FirstAsync();
        }

        var confirmedBookingId = results.First(x => x.Outcome == BookingOutcome.Confirmed).BookingId;
        await using var lookupDb = CreateDbContext();
        var memberToCancel = await lookupDb.ClassBookings
            .Where(x => x.Id == confirmedBookingId)
            .Select(x => x.UserId)
            .SingleAsync();

        await using var cancellationDb = CreateDbContext();
        var cancellation = await new ClassBookingRepository(
                cancellationDb,
                new AlwaysActiveMembershipAccessReader())
            .CancelAsync(memberToCancel, classId, CancellationToken.None);

        Assert.Equal(BookingOutcome.Cancelled, cancellation.Outcome);
        Assert.Equal(firstWaitingMember, cancellation.PromotedMemberId);

        await using var finalDb = CreateDbContext();
        var promoted = await finalDb.ClassBookings.SingleAsync(
            x => x.ClassId == classId && x.UserId == firstWaitingMember);
        var finalClass = await finalDb.Classes.SingleAsync(x => x.Id == classId);
        Assert.Equal(BookingStatus.Confirmed, promoted.Status);
        Assert.Equal(2, finalClass.CurrentEnrolled);
    }

    [DockerFact]
    public async Task ConcurrentBooking_UsesRoomCapacityWhenItIsLowerThanClassCapacity()
    {
        var classId = Guid.NewGuid();
        var roomId = Guid.NewGuid();
        var members = Enumerable.Range(0, 4).Select(_ => Guid.NewGuid()).ToArray();
        await SeedClassAsync(classId, capacity: 4, roomId: roomId, roomMaxCapacity: 2);

        var start = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var bookingTasks = members.Select(async memberId =>
        {
            await start.Task;
            await using var db = CreateDbContext();
            return await new ClassBookingRepository(db, new AlwaysActiveMembershipAccessReader())
                .BookAsync(memberId, classId, subscriptionId: null, CancellationToken.None);
        }).ToArray();

        start.SetResult();
        var results = await Task.WhenAll(bookingTasks);

        Assert.Equal(2, results.Count(x => x.Outcome == BookingOutcome.Confirmed));
        Assert.Equal(2, results.Count(x => x.Outcome == BookingOutcome.Waitlisted));

        Guid confirmedMember;
        Guid firstWaitingMember;
        await using (var lookupDb = CreateDbContext())
        {
            confirmedMember = await lookupDb.ClassBookings
                .Where(x => x.ClassId == classId && x.Status == BookingStatus.Confirmed)
                .Select(x => x.UserId)
                .FirstAsync();
            firstWaitingMember = await lookupDb.ClassBookings
                .Where(x => x.ClassId == classId && x.Status == BookingStatus.Waiting)
                .OrderBy(x => x.CreatedAt)
                .ThenBy(x => x.Id)
                .Select(x => x.UserId)
                .FirstAsync();
        }

        await using (var cancellationDb = CreateDbContext())
        {
            var cancellation = await new ClassBookingRepository(
                    cancellationDb,
                    new AlwaysActiveMembershipAccessReader())
                .CancelAsync(confirmedMember, classId, CancellationToken.None);
            Assert.Equal(firstWaitingMember, cancellation.PromotedMemberId);
        }

        await using var verificationDb = CreateDbContext();
        Assert.Equal(
            2,
            await verificationDb.ClassBookings.CountAsync(
                x => x.ClassId == classId && x.Status == BookingStatus.Confirmed));
        Assert.Equal(
            BookingStatus.Confirmed,
            await verificationDb.ClassBookings
                .Where(x => x.ClassId == classId && x.UserId == firstWaitingMember)
                .Select(x => x.Status)
                .SingleAsync());
    }

    [DockerFact]
    public async Task BookAsync_ReturnsUnavailableWhenAssignedRoomIsInactive()
    {
        var classId = Guid.NewGuid();
        var roomId = Guid.NewGuid();
        var memberId = Guid.NewGuid();
        await SeedClassAsync(
            classId,
            capacity: 10,
            roomId: roomId,
            roomMaxCapacity: 10,
            roomIsActive: false);

        await using var db = CreateDbContext();
        var result = await new ClassBookingRepository(db, new AlwaysActiveMembershipAccessReader())
            .BookAsync(memberId, classId, subscriptionId: null, CancellationToken.None);

        Assert.Equal(BookingOutcome.ClassUnavailable, result.Outcome);
        Assert.False(await db.ClassBookings.AnyAsync(x => x.UserId == memberId && x.ClassId == classId));
    }

    [DockerFact]
    public async Task CancelAsync_RejectsClassThatAlreadyStarted()
    {
        var classId = Guid.NewGuid();
        var memberId = Guid.NewGuid();

        await using (var seedDb = CreateDbContext())
        {
            seedDb.Classes.Add(new GroupClass(
                classId,
                Guid.NewGuid(),
                Guid.NewGuid(),
                Guid.NewGuid(),
                "Past class",
                DateTimeOffset.UtcNow.AddHours(-2),
                60,
                10));
            await seedDb.SaveChangesAsync();

            seedDb.ClassBookings.Add(new ClassBooking(
                Guid.NewGuid(),
                memberId,
                classId,
                null,
                BookingStatus.Confirmed,
                DateTimeOffset.UtcNow.AddDays(-1)));
            await seedDb.SaveChangesAsync();
        }

        await using var cancellationDb = CreateDbContext();
        var result = await new ClassBookingRepository(
                cancellationDb,
                new AlwaysActiveMembershipAccessReader())
            .CancelAsync(memberId, classId, CancellationToken.None);

        Assert.Equal(BookingOutcome.ClassUnavailable, result.Outcome);
        Assert.Equal(
            BookingStatus.Confirmed,
            await cancellationDb.ClassBookings
                .Where(x => x.UserId == memberId && x.ClassId == classId)
                .Select(x => x.Status)
                .SingleAsync());
    }

    [DockerFact]
    public async Task CancelAsync_SkipsWaitlistedMemberWithoutActiveAccess()
    {
        var classId = Guid.NewGuid();
        var members = Enumerable.Range(0, 3).Select(_ => Guid.NewGuid()).ToArray();
        await SeedClassAsync(classId, capacity: 1);

        foreach (var memberId in members)
        {
            await using var bookingDb = CreateDbContext();
            await new ClassBookingRepository(bookingDb, new AlwaysActiveMembershipAccessReader())
                .BookAsync(memberId, classId, subscriptionId: null, CancellationToken.None);
        }

        Guid confirmedMember;
        Guid[] waitingMembers;
        await using (var lookupDb = CreateDbContext())
        {
            confirmedMember = await lookupDb.ClassBookings
                .Where(x => x.ClassId == classId && x.Status == BookingStatus.Confirmed)
                .Select(x => x.UserId)
                .SingleAsync();
            waitingMembers = await lookupDb.ClassBookings
                .Where(x => x.ClassId == classId && x.Status == BookingStatus.Waiting)
                .OrderBy(x => x.CreatedAt)
                .ThenBy(x => x.Id)
                .Select(x => x.UserId)
                .ToArrayAsync();
        }

        await using var cancellationDb = CreateDbContext();
        var result = await new ClassBookingRepository(
                cancellationDb,
                new SelectiveMembershipAccessReader(waitingMembers[0]))
            .CancelAsync(confirmedMember, classId, CancellationToken.None);

        Assert.Equal(waitingMembers[1], result.PromotedMemberId);
        Assert.Equal(
            BookingStatus.Waiting,
            await cancellationDb.ClassBookings
                .Where(x => x.ClassId == classId && x.UserId == waitingMembers[0])
                .Select(x => x.Status)
                .SingleAsync());
        Assert.Equal(
            BookingStatus.Confirmed,
            await cancellationDb.ClassBookings
                .Where(x => x.ClassId == classId && x.UserId == waitingMembers[1])
                .Select(x => x.Status)
                .SingleAsync());
    }

    private SmartGymDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseNpgsql(_postgres.GetConnectionString())
            .Options;
        return new SmartGymDbContext(options);
    }

    private async Task SeedClassAsync(
        Guid classId,
        int capacity,
        Guid? roomId = null,
        int? roomMaxCapacity = null,
        bool roomIsActive = true)
    {
        await using var db = CreateDbContext();
        if (roomId.HasValue)
        {
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO rooms (id, max_capacity, status) VALUES ({roomId.Value}, {roomMaxCapacity ?? capacity}, {roomIsActive})");
        }

        var groupClass = new GroupClass(
            classId,
            sportId: Guid.NewGuid(),
            coachId: null,
            facilityId: null,
            className: "Concurrent booking test",
            scheduleTime: DateTimeOffset.UtcNow.AddDays(7),
            durationMinutes: 60,
            capacity);
        if (roomId.HasValue)
            groupClass.AssignRoom(roomId.Value, "Test room");

        db.Classes.Add(groupClass);
        await db.SaveChangesAsync();
    }

    private sealed class AlwaysActiveMembershipAccessReader : IMembershipAccessReader
    {
        public Task<bool> HasActiveAccessAsync(
            Guid memberId,
            Guid sportId,
            Guid? subscriptionId,
            CancellationToken cancellationToken) => Task.FromResult(true);
    }

    private sealed class SelectiveMembershipAccessReader(Guid deniedMemberId) : IMembershipAccessReader
    {
        public Task<bool> HasActiveAccessAsync(
            Guid memberId,
            Guid sportId,
            Guid? subscriptionId,
            CancellationToken cancellationToken) => Task.FromResult(memberId != deniedMemberId);
    }
}

public sealed class DockerFactAttribute : FactAttribute
{
    public DockerFactAttribute()
    {
        if (!string.Equals(
                Environment.GetEnvironmentVariable("RUN_DOCKER_TESTS"),
                "1",
                StringComparison.OrdinalIgnoreCase))
        {
            Skip = "Set RUN_DOCKER_TESTS=1 to run PostgreSQL Testcontainers tests.";
        }
    }
}
