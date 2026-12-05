using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Memberships;
using SmartGym.Infrastructure.Memberships;

namespace SmartGym.Infrastructure;

public static partial class DependencyInjection
{
    private static IServiceCollection AddPackageRepositories(this IServiceCollection services)
    {
        services.AddScoped<IPackageRepository, PackageRepository>();
        return services;
    }
}
