using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence;

public partial class SmartGymDbContext
{
    public DbSet<Sport> Sports => Set<Sport>();
    public DbSet<Facility> Facilities => Set<Facility>();
    public DbSet<FacilitySport> FacilitySports => Set<FacilitySport>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<RoomSport> RoomSports => Set<RoomSport>();
    public DbSet<CoachSport> CoachSports => Set<CoachSport>();
}
