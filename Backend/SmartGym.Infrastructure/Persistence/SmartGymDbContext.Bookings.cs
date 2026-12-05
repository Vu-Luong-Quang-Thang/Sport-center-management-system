using Microsoft.EntityFrameworkCore;
using SmartGym.Domain.Bookings;

namespace SmartGym.Infrastructure.Persistence;

public partial class SmartGymDbContext
{
    public DbSet<GroupClass> Classes => Set<GroupClass>();
    public DbSet<ClassBooking> ClassBookings => Set<ClassBooking>();
}
