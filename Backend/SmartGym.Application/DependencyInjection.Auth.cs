using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Auth;

namespace SmartGym.Application;

public static partial class DependencyInjection
{
    private static IServiceCollection AddAuthApplication(this IServiceCollection services)
    {
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IAccountRecoveryService, AccountRecoveryService>();
        return services;
    }
}
