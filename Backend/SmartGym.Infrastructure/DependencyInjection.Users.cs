using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Users;
using SmartGym.Infrastructure.Users;

namespace SmartGym.Infrastructure;

public static partial class DependencyInjection
{
    private static IServiceCollection AddUserRepositories(this IServiceCollection services)
    {
        services.AddScoped<IUserRepository, UserRepository>();
        return services;
    }
}
