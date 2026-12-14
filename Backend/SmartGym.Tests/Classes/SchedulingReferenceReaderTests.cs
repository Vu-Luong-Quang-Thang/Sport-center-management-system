using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Classes;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Classes;

public sealed class SchedulingReferenceReaderTests
{
    [Fact]
    public async Task GetRoomsAsync_ReadsOnlyActiveRoomsWithInMemoryProvider()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new SmartGymDbContext(options);
        var activeRoom = CreateRoom("Studio A", 12, isActive: true);
        var inactiveRoom = CreateRoom("Studio khóa", 20, isActive: false);
        db.Rooms.AddRange(activeRoom, inactiveRoom);
        await db.SaveChangesAsync();

        var rooms = await new SchedulingReferenceReader(db)
            .GetRoomsAsync([activeRoom.Id, inactiveRoom.Id], CancellationToken.None);

        var room = Assert.Single(rooms).Value;
        Assert.Equal(activeRoom.Id, room.Id);
        Assert.Equal("Studio A", room.Name);
        Assert.Equal(12, room.MaxCapacity);
    }

    [Fact]
    public async Task GetRoomAsync_And_IsSportOfferedAtFacilityAsync_ReadP0CatalogRelations()
    {
        var options = new DbContextOptionsBuilder<SmartGymDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new SmartGymDbContext(options);

        var facilityId = Guid.NewGuid();
        var yogaId = Guid.NewGuid();
        var boxingId = Guid.NewGuid();
        var room = CreateRoom("Studio Đa Năng", 16, isActive: true, facilityId: facilityId);

        db.Rooms.Add(room);
        db.RoomSports.Add(new RoomSport { RoomId = room.Id, SportId = yogaId });
        db.FacilitySports.Add(new FacilitySport { FacilityId = facilityId, SportId = yogaId, Status = true });
        db.FacilitySports.Add(new FacilitySport { FacilityId = facilityId, SportId = boxingId, Status = false });
        await db.SaveChangesAsync();

        var reader = new SchedulingReferenceReader(db);
        var loadedRoom = await reader.GetRoomAsync(room.Id, CancellationToken.None);

        Assert.NotNull(loadedRoom);
        Assert.Equal(facilityId, loadedRoom.FacilityId);
        Assert.NotNull(loadedRoom.SportIds);
        Assert.Single(loadedRoom.SportIds, yogaId);

        Assert.True(await reader.IsSportOfferedAtFacilityAsync(facilityId, yogaId, CancellationToken.None));
        Assert.False(await reader.IsSportOfferedAtFacilityAsync(facilityId, boxingId, CancellationToken.None));
    }

    private static Room CreateRoom(string name, int maxCapacity, bool isActive, Guid? facilityId = null) => new()
    {
        Id = Guid.NewGuid(),
        FacilityId = facilityId ?? Guid.NewGuid(),
        Name = name,
        MaxCapacity = maxCapacity,
        Status = isActive
    };
}
