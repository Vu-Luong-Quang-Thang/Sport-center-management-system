using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Bookings;
using SmartGym.Infrastructure.Bookings;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddBookingInfrastructure(
        this IServiceCollection services,
        string connectionString)
    {
        services.AddDbContext<SmartGymDbContext>(options => options.UseNpgsql(connectionString));
        services.AddScoped<IClassBookingRepository, ClassBookingRepository>();
        services.AddScoped<IMembershipAccessReader, MembershipAccessReader>();
        services.AddScoped<IPersonalScheduleReader, PersonalScheduleReader>();
        return services;
    }
}
