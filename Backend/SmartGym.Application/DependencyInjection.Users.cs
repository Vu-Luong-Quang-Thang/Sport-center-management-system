using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Users;

namespace SmartGym.Application;

public static partial class DependencyInjection
{
    private static IServiceCollection AddUserServices(this IServiceCollection services)
    {
        services.AddScoped<IUserService, UserService>();
        return services;
    }
}
