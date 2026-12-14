using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Bookings;
using SmartGym.Domain.Common;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Foundation;

public sealed class P0FoundationSchemaTests
{
    [Fact]
    public void SmartGymDbContext_MapsP0FoundationTablesColumnsAndIndexes()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"p0-foundation-schema-{Guid.NewGuid()}")
            .Options;

        using var db = new SmartGymDbContext(options);

        var room = db.Model.FindEntityType(typeof(Room));
        var roomSport = db.Model.FindEntityType(typeof(RoomSport));
        var facilitySport = db.Model.FindEntityType(typeof(FacilitySport));
        var coach = db.Model.FindEntityType(typeof(Coach));
        var sport = db.Model.FindEntityType(typeof(Sport));
        var groupClass = db.Model.FindEntityType(typeof(GroupClass));
        var package = db.Model.FindEntityType(typeof(Package));
        var subscription = db.Model.FindEntityType(typeof(Subscription));
        var invoice = db.Model.FindEntityType(typeof(Invoice));
        var invoiceItem = db.Model.FindEntityType(typeof(InvoiceLineItem));

        Assert.NotNull(room);
        Assert.Equal("public", room.GetSchema());
        Assert.Equal("rooms", room.GetTableName());
        Assert.Equal("facility_id", room.FindProperty(nameof(Room.FacilityId))?.GetColumnName());
        Assert.Equal("sport_id", room.FindProperty(nameof(Room.SportId))?.GetColumnName());
        Assert.Equal("max_capacity", room.FindProperty(nameof(Room.MaxCapacity))?.GetColumnName());
        Assert.Equal("room_type", room.FindProperty(nameof(Room.RoomType))?.GetColumnName());
        Assert.Equal("created_at", room.FindProperty(nameof(Room.CreatedAt))?.GetColumnName());

        Assert.NotNull(roomSport);
        Assert.Equal("room_sports", roomSport.GetTableName());
        Assert.Contains(
            roomSport.GetIndexes(),
            idx => idx.IsUnique
                && idx.Properties.Select(p => p.Name).SequenceEqual([nameof(RoomSport.RoomId), nameof(RoomSport.SportId)]));

        Assert.NotNull(facilitySport);
        Assert.Equal("facility_sports", facilitySport.GetTableName());
        Assert.Contains(
            facilitySport.GetIndexes(),
            idx => idx.IsUnique
                && idx.Properties.Select(p => p.Name).SequenceEqual([nameof(FacilitySport.FacilityId), nameof(FacilitySport.SportId)]));

        Assert.Equal("facility_id", coach?.FindProperty(nameof(Coach.FacilityId))?.GetColumnName());
        Assert.True(coach?.FindProperty(nameof(Coach.FacilityId))?.IsNullable);

        Assert.Equal("supports_private_class", sport?.FindProperty(nameof(Sport.SupportsPrivateClass))?.GetColumnName());
        Assert.Equal("requires_private_class", sport?.FindProperty(nameof(Sport.RequiresPrivateClass))?.GetColumnName());

        Assert.Equal("room_id", groupClass?.FindProperty(nameof(GroupClass.RoomId))?.GetColumnName());
        Assert.Equal("series_id", groupClass?.FindProperty(nameof(GroupClass.SeriesId))?.GetColumnName());
        Assert.Equal("session_number", groupClass?.FindProperty(nameof(GroupClass.SessionNumber))?.GetColumnName());
        Assert.Equal("class_type", groupClass?.FindProperty(nameof(GroupClass.ClassType))?.GetColumnName());

        Assert.Equal("tier_rank", package?.FindProperty(nameof(Package.TierRank))?.GetColumnName());
        Assert.Equal("facility_scope", package?.FindProperty(nameof(Package.FacilityScope))?.GetColumnName());
        Assert.Equal("class_discount_pct", package?.FindProperty(nameof(Package.ClassDiscountPct))?.GetColumnName());

        Assert.Equal("quantity", subscription?.FindProperty(nameof(Subscription.Quantity))?.GetColumnName());
        Assert.Equal("change_type", subscription?.FindProperty(nameof(Subscription.ChangeType))?.GetColumnName());
        Assert.Equal("previous_subscription_id", subscription?.FindProperty(nameof(Subscription.PreviousSubscriptionId))?.GetColumnName());
        Assert.Equal("credit_applied", subscription?.FindProperty(nameof(Subscription.CreditApplied))?.GetColumnName());

        Assert.Equal("invoice_type", invoice?.FindProperty(nameof(Invoice.InvoiceType))?.GetColumnName());
        Assert.Equal("description", invoiceItem?.FindProperty(nameof(InvoiceLineItem.Description))?.GetColumnName());
    }

    [Fact]
    public void TrainingOptions_WhitelistsAndDefaultsMatchP0Specification()
    {
        Assert.Equal(6, TrainingGoals.All.Count);
        Assert.True(TrainingGoals.IsSupported("WEIGHT_LOSS"));
        Assert.True(TrainingGoals.IsSupported("general_fitness"));
        Assert.False(TrainingGoals.IsSupported("custom_goal"));

        Assert.Equal(4, TrainingLevels.All.Count);
        Assert.True(TrainingLevels.IsSupported("Beginner"));
        Assert.True(TrainingLevels.IsSupported("all_levels"));
        Assert.False(TrainingLevels.IsSupported("pro_max"));

        Assert.True(ClassTypes.IsSupported("group"));
        Assert.True(ClassTypes.IsSupported("private"));
        Assert.False(ClassTypes.IsSupported("hybrid"));

        Assert.Equal(5, RoomTypes.All.Count);
        Assert.True(RoomTypes.IsSupported("pool"));
        Assert.True(RoomTypes.IsSupported("private"));
        Assert.False(RoomTypes.IsSupported("rooftop"));

        Assert.True(PackageFacilityScopes.IsSupported("single_facility"));
        Assert.True(PackageFacilityScopes.IsSupported("all_facilities"));
        Assert.False(PackageFacilityScopes.IsSupported("nationwide"));

        Assert.True(SubscriptionChangeTypes.IsSupported("new"));
        Assert.True(SubscriptionChangeTypes.IsSupported("upgrade"));
        Assert.True(SubscriptionChangeTypes.IsSupported("downgrade"));
        Assert.False(SubscriptionChangeTypes.IsSupported("swap"));

        Assert.True(InvoiceTypes.IsSupported("membership"));
        Assert.True(InvoiceTypes.IsSupported("upgrade"));
        Assert.True(InvoiceTypes.IsSupported("single_pass"));
        Assert.False(InvoiceTypes.IsSupported("expense"));

        Assert.Equal("upgraded", SubscriptionPaymentStatuses.Upgraded);
    }

    [Fact]
    public void DomainEntities_SupportBackwardCompatibleDefaultsAndNewP0Fields()
    {
        var sportId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();
        var roomId = Guid.NewGuid();
        var seriesId = Guid.NewGuid();
        var startAt = DateTimeOffset.UtcNow.AddDays(2);

        var legacyClass = GroupClass.CreateScheduled(
            sportId,
            coachId: null,
            facilityId,
            "Morning Yoga",
            startAt,
            60,
            15,
            "approved",
            level: "beginner",
            room: "Studio Yoga");

        Assert.Null(legacyClass.RoomId);
        Assert.Null(legacyClass.SeriesId);
        Assert.Null(legacyClass.SessionNumber);
        Assert.Equal(ClassTypes.Group, legacyClass.ClassType);

        var roomBoundClass = GroupClass.CreateScheduled(
            sportId,
            coachId: null,
            facilityId,
            "Private Swim 1-1",
            startAt,
            60,
            2,
            "approved",
            level: TrainingLevels.Intermediate,
            room: "Hồ bơi 1",
            roomId: roomId,
            seriesId: seriesId,
            sessionNumber: 1,
            classType: ClassTypes.Private);

        Assert.Equal(roomId, roomBoundClass.RoomId);
        Assert.Equal(seriesId, roomBoundClass.SeriesId);
        Assert.Equal(1, roomBoundClass.SessionNumber);
        Assert.Equal(ClassTypes.Private, roomBoundClass.ClassType);

        var newRoomId = Guid.NewGuid();
        roomBoundClass.AssignRoom(newRoomId, "  Hồ bơi VIP  ");
        Assert.Equal(newRoomId, roomBoundClass.RoomId);
        Assert.Equal("Hồ bơi VIP", roomBoundClass.Room);
        Assert.Throws<DomainException>(() => roomBoundClass.AssignRoom(Guid.Empty, "Room"));
        Assert.Throws<DomainException>(() => roomBoundClass.AssignRoom(newRoomId, "   "));

        Assert.Throws<DomainException>(() => GroupClass.CreateScheduled(
            sportId,
            null,
            facilityId,
            "Bad Type",
            startAt,
            60,
            10,
            "approved",
            classType: "vip_only"));

        Assert.Throws<DomainException>(() => GroupClass.CreateScheduled(
            sportId,
            null,
            facilityId,
            "Bad Session Number",
            startAt,
            60,
            10,
            "approved",
            sessionNumber: 0));

        var invoice = new Invoice(
            Guid.NewGuid(),
            Guid.NewGuid(),
            Guid.NewGuid(),
            563_333m,
            DateTime.UtcNow,
            invoiceType: InvoiceTypes.Upgrade);
        Assert.Equal(InvoiceTypes.Upgrade, invoice.InvoiceType);

        var lineItem = new InvoiceLineItem(
            Guid.NewGuid(),
            invoice.Id,
            3,
            490_000m,
            "Nâng cấp Standard (đã trừ bù 326.667đ)");
        Assert.Equal("Nâng cấp Standard (đã trừ bù 326.667đ)", lineItem.Description);

        Assert.Throws<DomainException>(() => new Invoice(
            Guid.NewGuid(),
            Guid.NewGuid(),
            Guid.NewGuid(),
            100_000m,
            DateTime.UtcNow,
            invoiceType: "unknown_type"));

        Assert.Throws<DomainException>(() => new InvoiceLineItem(
            Guid.NewGuid(),
            invoice.Id,
            1,
            100_000m,
            new string('x', 301)));
    }

    [Fact]
    public void P0MigrationSql_FileIsPresentAndScopedStrictlyToP0Tables()
    {
        var migrationPath = ResolveMigrationPath();
        Assert.True(File.Exists(migrationPath), $"Expected migration SQL file at: {migrationPath}");

        var sql = File.ReadAllText(migrationPath);
        Assert.Contains("CREATE TABLE IF NOT EXISTS public.facility_sports", sql);
        Assert.Contains("CREATE TABLE IF NOT EXISTS public.rooms", sql);
        Assert.Contains("CREATE TABLE IF NOT EXISTS public.room_sports", sql);
        Assert.Contains("ALTER TABLE public.coaches", sql);
        Assert.Contains("ALTER TABLE public.classes", sql);
        Assert.Contains("ALTER TABLE public.packages", sql);
        Assert.Contains("ALTER TABLE public.subscriptions", sql);
        Assert.Contains("ALTER TABLE public.invoices", sql);
        Assert.Contains("ALTER TABLE public.invoice_items", sql);
        Assert.Contains("trg_classes_sync_room_name", sql);
        Assert.Contains("trg_rooms_sync_classes_room_name", sql);

        // P1 tables must NOT be created in the P0 foundation migration.
        Assert.DoesNotContain("CREATE TABLE IF NOT EXISTS public.expenses", sql);
        Assert.DoesNotContain("CREATE TABLE IF NOT EXISTS public.refunds", sql);
        Assert.DoesNotContain("CREATE TABLE IF NOT EXISTS public.class_series", sql);
    }

    internal static string ResolveMigrationPath()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            var candidate = Path.Combine(
                dir.FullName,
                "Backend",
                "Database",
                "Migrations",
                "20261214_p0_post_demo_foundation.sql");
            if (File.Exists(candidate))
                return candidate;

            dir = dir.Parent;
        }

        throw new FileNotFoundException("Could not locate Backend/Database/Migrations/20261214_p0_post_demo_foundation.sql");
    }
}
