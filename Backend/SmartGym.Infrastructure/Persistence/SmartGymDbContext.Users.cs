using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Persistence;

public partial class SmartGymDbContext
{
    public DbSet<Coach> Coaches => Set<Coach>();
    public DbSet<CoachProfile> CoachProfiles => Set<CoachProfile>();
}
