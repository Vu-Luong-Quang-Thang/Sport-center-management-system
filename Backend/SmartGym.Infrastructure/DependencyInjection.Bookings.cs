using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Bookings;
using SmartGym.Infrastructure.Bookings;

namespace SmartGym.Infrastructure;

public static partial class DependencyInjection
{
    public static IServiceCollection AddBookingInfrastructure(this IServiceCollection services)
    {
        services.AddScoped<IClassBookingRepository, ClassBookingRepository>();
        services.AddScoped<IMembershipAccessReader, MembershipAccessReader>();
        services.AddScoped<IPersonalScheduleReader, PersonalScheduleReader>();
        return services;
    }
}
