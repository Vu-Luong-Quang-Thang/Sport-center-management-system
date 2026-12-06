using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence;

public partial class SmartGymDbContext
{
    public DbSet<Sport> Sports => Set<Sport>();
    public DbSet<Facility> Facilities => Set<Facility>();
    public DbSet<CoachSport> CoachSports => Set<CoachSport>();
}
