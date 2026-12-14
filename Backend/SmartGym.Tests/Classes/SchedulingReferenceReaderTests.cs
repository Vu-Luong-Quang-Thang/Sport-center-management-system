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

    private static Room CreateRoom(string name, int maxCapacity, bool isActive) => new()
    {
        Id = Guid.NewGuid(),
        FacilityId = Guid.NewGuid(),
        Name = name,
        MaxCapacity = maxCapacity,
        Status = isActive
    };
}
