using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Bookings;

namespace SmartGym.Application;

public static partial class DependencyInjection
{
    public static IServiceCollection AddBookingApplication(this IServiceCollection services)
    {
        services.AddScoped<BookingService>();
        services.AddScoped<PersonalScheduleService>();
        return services;
    }
}
