using Microsoft.EntityFrameworkCore;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Facilities;
using SmartGym.Application.Sports;
using SmartGym.Domain.Bookings;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Catalog;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Catalog;

public sealed class FacilityCatalogServiceTests
{
    [Fact]
    public async Task CreateAndFilterRooms_PrioritizesDedicatedRoomsAndEnforcesFacilitySportRule()
    {
        await using var db = CreateInMemoryDb();
        var (facility, yoga, swimming, _) = await SeedBaseCatalogAsync(db);

        var service = CreateService(db);

        // Offer Yoga and Swimming at facility, create 1 multi-purpose + 1 dedicated Yoga + 1 dedicated Swimming room.
        var generalRoom = await service.CreateRoomAsync(facility.Id, new RoomWriteRequest
        {
            Name = "Phòng Tập Đa Năng",
            MaxCapacity = 25,
            RoomType = RoomTypes.General
        });
        Assert.True(generalRoom.IsMultiPurpose);
        Assert.Empty(generalRoom.Sports);

        var yogaRoom = await service.CreateRoomAsync(facility.Id, new RoomWriteRequest
        {
            Name = "Studio Yoga A",
            MaxCapacity = 15,
            RoomType = RoomTypes.Studio,
            SportIds = [yoga.Id]
        });
        Assert.False(yogaRoom.IsMultiPurpose);
        Assert.Equal(yoga.Id, yogaRoom.SportId);
        Assert.Single(yogaRoom.Sports);

        await service.CreateRoomAsync(facility.Id, new RoomWriteRequest
        {
            Name = "Hồ bơi Olympic",
            MaxCapacity = 20,
            RoomType = RoomTypes.Pool,
            SportIds = [swimming.Id]
        });

        // Duplicate room name in same facility (case-insensitive) -> Conflict.
        await Assert.ThrowsAsync<ConflictException>(() =>
            service.CreateRoomAsync(facility.Id, new RoomWriteRequest
            {
                Name = "studio yoga a",
                MaxCapacity = 10,
                RoomType = RoomTypes.Studio
            }));

        // Invalid capacity / room type -> ArgumentException (400).
        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.CreateRoomAsync(facility.Id, new RoomWriteRequest
            {
                Name = "Phòng Lỗi",
                MaxCapacity = 0,
                RoomType = RoomTypes.General
            }));

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.CreateRoomAsync(facility.Id, new RoomWriteRequest
            {
                Name = "Phòng Lỗi Loại",
                MaxCapacity = 10,
                RoomType = "rooftop"
            }));

        // Filtering rooms by Yoga returns dedicated Studio Yoga A first, then multi-purpose room, excluding Hồ bơi.
        var yogaCompatibleRooms = await service.GetFacilityRoomsAsync(facility.Id, sportId: yoga.Id);
        Assert.Equal(2, yogaCompatibleRooms.Count);
        Assert.Equal("Studio Yoga A", yogaCompatibleRooms[0].Name);
        Assert.Equal("Phòng Tập Đa Năng", yogaCompatibleRooms[1].Name);
        Assert.DoesNotContain(yogaCompatibleRooms, r => r.Name == "Hồ bơi Olympic");
    }

    [Fact]
    public async Task CreateRoom_RejectsSportNotOfferedAtFacility()
    {
        await using var db = CreateInMemoryDb();
        var (facility, _, _, boxingNotOffered) = await SeedBaseCatalogAsync(db);
        var service = CreateService(db);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.CreateRoomAsync(facility.Id, new RoomWriteRequest
            {
                Name = "Sàn Boxing",
                MaxCapacity = 12,
                RoomType = RoomTypes.Studio,
                SportIds = [boxingNotOffered.Id]
            }));
    }

    [Fact]
    public async Task UpdateAndDeleteRoom_BlocksShrinkingBelowFutureClassCapacityAndProtectsHistory()
    {
        await using var db = CreateInMemoryDb();
        var (facility, yoga, _, _) = await SeedBaseCatalogAsync(db);
        var service = CreateService(db);

        var room = await service.CreateRoomAsync(facility.Id, new RoomWriteRequest
        {
            Name = "Studio 101",
            MaxCapacity = 20,
            RoomType = RoomTypes.Studio,
            SportIds = [yoga.Id]
        });

        // Future active class with capacity = 15.
        db.Classes.Add(GroupClass.CreateScheduled(
            yoga.Id,
            coachId: null,
            facility.Id,
            "Yoga Chiều",
            DateTimeOffset.UtcNow.AddDays(3),
            60,
            capacity: 15,
            approvalStatus: "approved",
            room: room.Name,
            roomId: room.Id));
        await db.SaveChangesAsync();

        // Shrinking room maxCapacity to 10 (< 15) MUST throw ConflictException.
        await Assert.ThrowsAsync<ConflictException>(() =>
            service.UpdateRoomAsync(facility.Id, room.Id, new RoomWriteRequest
            {
                Name = room.Name,
                MaxCapacity = 10,
                RoomType = RoomTypes.Studio,
                SportIds = [yoga.Id]
            }));

        // Updating to 15 (== 15) succeeds.
        var shrunk = await service.UpdateRoomAsync(facility.Id, room.Id, new RoomWriteRequest
        {
            Name = room.Name,
            MaxCapacity = 15,
            RoomType = RoomTypes.Studio,
            SportIds = [yoga.Id]
        });
        Assert.Equal(15, shrunk.MaxCapacity);

        // Deactivating or deleting room with future class MUST throw ConflictException.
        await Assert.ThrowsAsync<ConflictException>(() =>
            service.UpdateRoomAsync(facility.Id, room.Id, new RoomWriteRequest
            {
                Name = room.Name,
                MaxCapacity = 15,
                RoomType = RoomTypes.Studio,
                SportIds = [yoga.Id],
                IsActive = false
            }));
        await Assert.ThrowsAsync<ConflictException>(() =>
            service.DeleteRoomAsync(facility.Id, room.Id));

        // Create a second room with ONLY a past class -> delete soft-disables it instead of hard delete.
        var historicalRoom = await service.CreateRoomAsync(facility.Id, new RoomWriteRequest
        {
            Name = "Studio Cũ",
            MaxCapacity = 12,
            RoomType = RoomTypes.Studio
        });
        db.Classes.Add(GroupClass.CreateScheduled(
            yoga.Id,
            coachId: null,
            facility.Id,
            "Yoga Tuần Trước",
            DateTimeOffset.UtcNow.AddDays(-5),
            60,
            capacity: 10,
            approvalStatus: "approved",
            room: historicalRoom.Name,
            roomId: historicalRoom.Id));
        await db.SaveChangesAsync();

        var deleteResult = await service.DeleteRoomAsync(facility.Id, historicalRoom.Id);
        Assert.True(deleteResult.SoftDisabled);
        Assert.False((await db.Rooms.AsNoTracking().SingleAsync(r => r.Id == historicalRoom.Id)).Status);
    }

    [Fact]
    public async Task ReplaceFacilitySports_BlocksRemovingSportUsedByCoachRoomOrFutureClass()
    {
        await using var db = CreateInMemoryDb();
        var (facility, yoga, swimming, _) = await SeedBaseCatalogAsync(db);

        var coachUser = new User { Id = Guid.NewGuid(), FullName = "Coach Lan", Email = "lan@smartgym.vn", Status = true };
        var coach = new Coach { Id = Guid.NewGuid(), UserId = coachUser.Id, FacilityId = facility.Id, Status = true };
        db.Users.Add(coachUser);
        db.Coaches.Add(coach);
        db.CoachSports.Add(new CoachSport { CoachId = coach.Id, SportId = yoga.Id });
        await db.SaveChangesAsync();

        var service = CreateService(db);

        // Removing Yoga while an active coach at this facility teaches Yoga -> Conflict.
        await Assert.ThrowsAsync<ConflictException>(() =>
            service.ReplaceFacilitySportsAsync(facility.Id, new UpdateFacilitySportsRequest([swimming.Id])));

        // Removing Swimming (unused) succeeds cleanly.
        var updated = await service.ReplaceFacilitySportsAsync(facility.Id, new UpdateFacilitySportsRequest([yoga.Id]));
        Assert.Single(updated.Sports);
        Assert.Equal(yoga.Id, updated.Sports[0].SportId);
    }

    [Fact]
    public async Task AssignCoachFacility_And_CoachSportService_EnforceOneFacilityPerCoachRules()
    {
        await using var db = CreateInMemoryDb();
        var (facilityA, yoga, swimming, boxing) = await SeedBaseCatalogAsync(db);

        var facilityB = new Facility { Id = Guid.NewGuid(), Name = "Cơ sở Quận 7", Address = "Quận 7", Status = true };
        db.Facilities.Add(facilityB);
        db.FacilitySports.Add(new FacilitySport { FacilityId = facilityB.Id, SportId = boxing.Id, Status = true });

        var coachUser = new User { Id = Guid.NewGuid(), FullName = "Coach Nam", Email = "nam@smartgym.vn", Status = true };
        var coach = new Coach { Id = Guid.NewGuid(), UserId = coachUser.Id, FacilityId = facilityA.Id, Status = true };
        db.Users.Add(coachUser);
        db.Coaches.Add(coach);
        await db.SaveChangesAsync();

        var catalogService = CreateService(db);
        var coachSportService = new CoachSportService(
            new CoachSportRepository(db),
            new SportRepository(db),
            new FacilityCatalogRepository(db));

        // Assigning Boxing (NOT offered at Facility A) to coach at Facility A -> Conflict.
        await Assert.ThrowsAsync<ConflictException>(() =>
            coachSportService.ReplaceCoachSportsAsync(coach.Id, new AssignCoachSportsRequest([boxing.Id])));

        // Assigning Yoga + Swimming (both offered at Facility A) succeeds.
        var assigned = await coachSportService.ReplaceCoachSportsAsync(
            coach.Id,
            new AssignCoachSportsRequest([yoga.Id, swimming.Id]));
        Assert.Equal(2, assigned.Sports.Count);
        Assert.Equal(facilityA.Id, assigned.FacilityId);
        Assert.Equal(facilityA.Name, assigned.FacilityName);

        // Cascading filter GET /api/facilities/{facilityA}/coaches?sportId=yoga returns Coach Nam.
        var filteredCoaches = await catalogService.GetFacilityCoachesAsync(facilityA.Id, sportId: yoga.Id, includeEmail: true);
        Assert.Single(filteredCoaches);
        Assert.Equal("Coach Nam", filteredCoaches[0].FullName);
        Assert.Equal("nam@smartgym.vn", filteredCoaches[0].Email);
        Assert.Empty(await catalogService.GetFacilityCoachesAsync(facilityA.Id, sportId: boxing.Id));

        // Switching coach to Facility B fails because Facility B doesn't offer Yoga/Swimming.
        await Assert.ThrowsAsync<ConflictException>(() =>
            catalogService.AssignCoachFacilityAsync(coach.Id, new AssignCoachFacilityRequest(facilityB.Id)));

        // Enable Yoga & Swimming at Facility B, add a future class at Facility A -> still blocked by future class!
        db.FacilitySports.AddRange(
            new FacilitySport { FacilityId = facilityB.Id, SportId = yoga.Id, Status = true },
            new FacilitySport { FacilityId = facilityB.Id, SportId = swimming.Id, Status = true });
        var futureClass = GroupClass.CreateScheduled(
            yoga.Id,
            coach.Id,
            facilityA.Id,
            "Yoga Sáng",
            DateTimeOffset.UtcNow.AddDays(2),
            60,
            10,
            "pending");
        db.Classes.Add(futureClass);
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<ConflictException>(() =>
            catalogService.AssignCoachFacilityAsync(coach.Id, new AssignCoachFacilityRequest(facilityB.Id)));

        // Reject future class -> now moving coach to Facility B succeeds!
        futureClass.Reject();
        await db.SaveChangesAsync();

        var moved = await catalogService.AssignCoachFacilityAsync(coach.Id, new AssignCoachFacilityRequest(facilityB.Id));
        Assert.Equal(facilityB.Id, moved.FacilityId);
        Assert.Equal(facilityB.Name, moved.FacilityName);
    }

    [Fact]
    public async Task SportService_RequiresPrivateClass_AutomaticallyEnablesSupportsPrivateClass()
    {
        await using var db = CreateInMemoryDb();
        var sportService = new SportService(new SportRepository(db));

        var created = await sportService.CreateSportAsync(new SportWriteRequest
        {
            Name = "Bơi 1-1 Chuyên sâu",
            RequiresPrivateClass = true,
            SupportsPrivateClass = false
        });

        Assert.True(created.RequiresPrivateClass);
        Assert.True(created.SupportsPrivateClass);
    }

    private static SmartGymDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase($"facility-catalog-tests-{Guid.NewGuid()}")
            .Options;
        return new SmartGymDbContext(options);
    }

    private static FacilityCatalogService CreateService(SmartGymDbContext db) =>
        new(
            new FacilityRepository(db),
            new SportRepository(db),
            new CoachSportRepository(db),
            new FacilityCatalogRepository(db));

    private static async Task<(Facility Facility, Sport Yoga, Sport Swimming, Sport BoxingNotOffered)> SeedBaseCatalogAsync(
        SmartGymDbContext db)
    {
        var facility = new Facility { Id = Guid.NewGuid(), Name = "Cơ sở Quận 1", Address = "Quận 1", Status = true };
        var yoga = new Sport { Id = Guid.NewGuid(), Name = "Yoga", Status = true };
        var swimming = new Sport { Id = Guid.NewGuid(), Name = "Bơi lội", Status = true, SupportsPrivateClass = true };
        var boxing = new Sport { Id = Guid.NewGuid(), Name = "Boxing", Status = true };

        db.Facilities.Add(facility);
        db.Sports.AddRange(yoga, swimming, boxing);
        db.FacilitySports.AddRange(
            new FacilitySport { FacilityId = facility.Id, SportId = yoga.Id, Status = true },
            new FacilitySport { FacilityId = facility.Id, SportId = swimming.Id, Status = true });

        await db.SaveChangesAsync();
        return (facility, yoga, swimming, boxing);
    }
}
