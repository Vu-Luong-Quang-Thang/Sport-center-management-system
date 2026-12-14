using Microsoft.EntityFrameworkCore;
using Npgsql;
using SmartGym.Domain.Constants;
using SmartGym.Infrastructure.Persistence;
using SmartGym.Tests.Bookings;
using Testcontainers.PostgreSql;

namespace SmartGym.Tests.Foundation;

public sealed class P0FoundationMigrationPostgresTests : IAsyncLifetime
{
    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:16-alpine")
        .WithDatabase("smartgym_p0_migration_tests")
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
            CREATE TABLE public.roles (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                name VARCHAR(100) NOT NULL UNIQUE,
                description TEXT NULL
            );

            CREATE TABLE public.users (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                role_id UUID NULL REFERENCES public.roles(id),
                full_name TEXT NOT NULL,
                phone_number VARCHAR(50) NULL,
                email VARCHAR(255) NULL UNIQUE,
                password_hash TEXT NULL,
                avatar_url TEXT NULL,
                date_of_birth DATE NULL,
                gender VARCHAR(30) NULL,
                emergency_contact TEXT NULL,
                status BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                member_code VARCHAR(50) NULL UNIQUE,
                training_goal TEXT NULL,
                training_level VARCHAR(50) NULL,
                address TEXT NULL
            );

            CREATE TABLE public.facilities (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                name VARCHAR(200) NOT NULL,
                address TEXT NULL,
                hotline VARCHAR(50) NULL,
                image_url TEXT NULL,
                status BOOLEAN NOT NULL DEFAULT TRUE
            );

            CREATE TABLE public.sports (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                name VARCHAR(200) NOT NULL,
                description TEXT NULL,
                image_url TEXT NULL,
                status BOOLEAN NOT NULL DEFAULT TRUE
            );

            CREATE TABLE public.coaches (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID NOT NULL UNIQUE REFERENCES public.users(id),
                specialty TEXT NULL,
                bio TEXT NULL,
                experience_years INTEGER NULL DEFAULT 0,
                rating NUMERIC NULL DEFAULT 0,
                status BOOLEAN NOT NULL DEFAULT TRUE
            );

            CREATE TABLE public.coach_sports (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                coach_id UUID NOT NULL REFERENCES public.coaches(id) ON DELETE CASCADE,
                sport_id UUID NOT NULL REFERENCES public.sports(id) ON DELETE CASCADE
            );

            CREATE TABLE public.packages (
                id VARCHAR(100) PRIMARY KEY,
                name TEXT NOT NULL,
                tagline TEXT NULL,
                package_type VARCHAR(30) NOT NULL DEFAULT 'sport',
                monthly_price NUMERIC(12, 2) NULL,
                yearly_price NUMERIC(12, 2) NULL,
                description TEXT NULL,
                status BOOLEAN NOT NULL DEFAULT TRUE,
                catalog_json JSONB NULL
            );

            CREATE TABLE public.subscriptions (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID NOT NULL REFERENCES public.users(id),
                package_id VARCHAR(100) NULL REFERENCES public.packages(id),
                sport_id UUID NULL,
                facility_id UUID NULL,
                billing_period VARCHAR(20) NULL,
                duration_months INTEGER NULL,
                total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
                discount_pct NUMERIC(6, 2) NOT NULL DEFAULT 0,
                discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
                package_snapshot_json JSONB NULL,
                payment_method VARCHAR(30) NULL,
                payment_status VARCHAR(30) NOT NULL DEFAULT 'pending',
                start_date DATE NOT NULL DEFAULT CURRENT_DATE,
                end_date DATE NOT NULL DEFAULT CURRENT_DATE,
                auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                paid_at TIMESTAMPTZ NULL
            );

            CREATE TABLE public.classes (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                sport_id UUID NULL REFERENCES public.sports(id),
                coach_id UUID NULL REFERENCES public.coaches(id),
                facility_id UUID NULL REFERENCES public.facilities(id),
                class_name VARCHAR(200) NOT NULL,
                schedule_time TIMESTAMPTZ NOT NULL,
                duration_minutes INTEGER NOT NULL,
                capacity INTEGER NOT NULL,
                current_enrolled INTEGER NOT NULL DEFAULT 0,
                status BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                level VARCHAR(50) NULL,
                room VARCHAR(100) NULL,
                approval_status VARCHAR(50) NOT NULL DEFAULT 'approved'
            );

            CREATE TABLE public.invoices (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID NULL REFERENCES public.users(id),
                subscription_id UUID NULL REFERENCES public.subscriptions(id),
                created_by UUID NULL,
                facility_id UUID NULL,
                total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
                payment_method VARCHAR(50) NULL,
                payment_status VARCHAR(50) NOT NULL DEFAULT 'pending',
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                paid_at TIMESTAMPTZ NULL,
                collected_by_user_id UUID NULL,
                gateway_transaction_reference VARCHAR(150) NULL,
                note VARCHAR(500) NULL
            );

            CREATE TABLE public.invoice_items (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
                quantity INTEGER NOT NULL DEFAULT 1,
                unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0
            );

            -- Seed representative baseline records to verify backfill & normalization
            INSERT INTO public.facilities (id, name, status)
            VALUES ('11111111-1111-1111-1111-111111111111', 'Cơ sở Quận 1', TRUE);

            INSERT INTO public.sports (id, name, status)
            VALUES ('22222222-2222-2222-2222-222222222222', 'Yoga', TRUE);

            INSERT INTO public.users (id, full_name, email, training_goal, training_level, status)
            VALUES ('33333333-3333-3333-3333-333333333333', 'Coach Minh', 'coach.minh@smartgym.vn', 'Giảm cân', 'Cơ bản', TRUE);

            INSERT INTO public.coaches (id, user_id, status)
            VALUES ('44444444-4444-4444-4444-444444444444', '33333333-3333-3333-3333-333333333333', TRUE);

            INSERT INTO public.classes (id, sport_id, coach_id, facility_id, class_name, schedule_time, duration_minutes, capacity, level, room)
            VALUES (
                '55555555-5555-5555-5555-555555555555',
                '22222222-2222-2222-2222-222222222222',
                '44444444-4444-4444-4444-444444444444',
                '11111111-1111-1111-1111-111111111111',
                'Yoga Sáng',
                NOW() + INTERVAL '2 days',
                60,
                18,
                'Cơ bản',
                'Studio A'
            );

            INSERT INTO public.packages (id, name, package_type, monthly_price, status)
            VALUES
                ('basic-monthly', 'Gói Basic', 'membership', 490000, TRUE),
                ('standard-monthly', 'Gói Standard', 'membership', 890000, TRUE),
                ('premium-monthly', 'Gói Premium', 'membership', 1490000, TRUE);

            INSERT INTO public.subscriptions (id, user_id, package_id, facility_id, billing_period, duration_months, total_amount, payment_status)
            VALUES (
                '66666666-6666-6666-6666-666666666666',
                '33333333-3333-3333-3333-333333333333',
                'basic-monthly',
                '11111111-1111-1111-1111-111111111111',
                'monthly',
                1,
                490000,
                'completed'
            );

            INSERT INTO public.invoices (id, user_id, subscription_id, facility_id, total_amount, payment_method, payment_status)
            VALUES (
                '77777777-7777-7777-7777-777777777777',
                '33333333-3333-3333-3333-333333333333',
                '66666666-6666-6666-6666-666666666666',
                '11111111-1111-1111-1111-111111111111',
                490000,
                'cash',
                'completed'
            );

            INSERT INTO public.invoice_items (id, invoice_id, quantity, unit_price)
            VALUES (
                '88888888-8888-8888-8888-888888888888',
                '77777777-7777-7777-7777-777777777777',
                1,
                490000
            );
            """;
        await command.ExecuteNonQueryAsync();
    }

    public Task DisposeAsync() => _postgres.DisposeAsync().AsTask();

    [DockerFact]
    public async Task P0MigrationSql_ExecutesIdempotentlyAndMatchesEfCoreModel()
    {
        var sql = await File.ReadAllTextAsync(P0FoundationSchemaTests.ResolveMigrationPath());

        await using (var connection = new NpgsqlConnection(_postgres.GetConnectionString()))
        {
            await connection.OpenAsync();

            // Execute twice to prove strict idempotency.
            for (var run = 0; run < 2; run++)
            {
                await using var cmd = connection.CreateCommand();
                cmd.CommandText = sql;
                await cmd.ExecuteNonQueryAsync();
            }
        }

        var dbOptions = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseNpgsql(_postgres.GetConnectionString())
            .Options;

        await using var db = new SmartGymDbContext(dbOptions);

        var facilitySports = await db.FacilitySports.AsNoTracking().ToListAsync();
        Assert.Single(facilitySports);

        var rooms = await db.Rooms.AsNoTracking().OrderBy(r => r.Name).ToListAsync();
        Assert.True(rooms.Count >= 4); // Studio A + 3 default rooms
        Assert.Contains(rooms, r => r.Name == "Studio A" && r.MaxCapacity >= 20);

        var roomSports = await db.RoomSports.AsNoTracking().ToListAsync();
        Assert.NotEmpty(roomSports);

        var coach = await db.Coaches.AsNoTracking().SingleAsync();
        Assert.Equal(Guid.Parse("11111111-1111-1111-1111-111111111111"), coach.FacilityId);

        var groupClass = await db.Classes.AsNoTracking().SingleAsync();
        Assert.NotNull(groupClass.RoomId);
        Assert.Equal(TrainingLevels.Beginner, groupClass.Level);
        Assert.Equal(ClassTypes.Group, groupClass.ClassType);

        var user = await db.Users.AsNoTracking().SingleAsync();
        Assert.Equal(TrainingGoals.WeightLoss, user.TrainingGoal);
        Assert.Equal(TrainingLevels.Beginner, user.TrainingLevel);

        var packages = await db.Packages.AsNoTracking().ToDictionaryAsync(p => p.Id);
        Assert.Equal(1, packages["basic-monthly"].TierRank);
        Assert.Equal(PackageFacilityScopes.SingleFacility, packages["basic-monthly"].FacilityScope);
        Assert.Equal(2, packages["standard-monthly"].TierRank);
        Assert.Equal(PackageFacilityScopes.AllFacilities, packages["standard-monthly"].FacilityScope);
        Assert.Equal(3, packages["premium-monthly"].TierRank);

        var subscription = await db.Subscriptions.AsNoTracking().SingleAsync();
        Assert.Equal(1, subscription.Quantity);
        Assert.Equal(SubscriptionChangeTypes.New, subscription.ChangeType);
        Assert.Equal(0m, subscription.CreditApplied);
        Assert.Null(subscription.PreviousSubscriptionId);

        var invoice = await db.Invoices.Include(i => i.Items).AsNoTracking().SingleAsync();
        Assert.Equal(InvoiceTypes.Membership, invoice.InvoiceType);
        Assert.Single(invoice.Items);
        Assert.Null(invoice.Items.Single().Description);

        // Verify reverse-sync triggers: updating classes.room_id auto-syncs classes.room,
        // and renaming a room auto-propagates to classes.room.
        var targetRoom = rooms.First(r => r.Name == "Studio Yoga & Nhóm");
        await using (var triggerConn = new NpgsqlConnection(_postgres.GetConnectionString()))
        {
            await triggerConn.OpenAsync();

            await using (var updateClassCmd = triggerConn.CreateCommand())
            {
                updateClassCmd.CommandText = """
                    UPDATE public.classes
                    SET room_id = @roomId, room = 'Stale Room Text'
                    WHERE id = '55555555-5555-5555-5555-555555555555';
                    """;
                updateClassCmd.Parameters.AddWithValue("roomId", targetRoom.Id);
                await updateClassCmd.ExecuteNonQueryAsync();
            }

            var syncedRoomName = await db.Classes.AsNoTracking()
                .Where(c => c.Id == Guid.Parse("55555555-5555-5555-5555-555555555555"))
                .Select(c => c.Room)
                .SingleAsync();
            Assert.Equal("Studio Yoga & Nhóm", syncedRoomName);

            await using (var renameRoomCmd = triggerConn.CreateCommand())
            {
                renameRoomCmd.CommandText = """
                    UPDATE public.rooms
                    SET name = 'Studio Yoga Tầng 2'
                    WHERE id = @roomId;
                    """;
                renameRoomCmd.Parameters.AddWithValue("roomId", targetRoom.Id);
                await renameRoomCmd.ExecuteNonQueryAsync();
            }

            var propagatedRoomName = await db.Classes.AsNoTracking()
                .Where(c => c.Id == Guid.Parse("55555555-5555-5555-5555-555555555555"))
                .Select(c => c.Room)
                .SingleAsync();
            Assert.Equal("Studio Yoga Tầng 2", propagatedRoomName);
        }
    }
}
