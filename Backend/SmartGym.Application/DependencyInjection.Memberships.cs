using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Memberships;

namespace SmartGym.Application;

public static partial class DependencyInjection
{
    private static IServiceCollection AddPackageServices(this IServiceCollection services)
    {
        services.AddScoped<IPackageService, PackageService>();
        services.AddScoped<ISubscriptionService, SubscriptionService>();
        services.AddScoped<IFrontDeskRegistrationService, FrontDeskRegistrationService>();
        return services;
    }
}
