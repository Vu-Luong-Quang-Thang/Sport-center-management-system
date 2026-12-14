using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Facilities;
using SmartGym.Application.Sports;
using SmartGym.Infrastructure.Catalog;

namespace SmartGym.Infrastructure;

public static partial class DependencyInjection
{
    private static IServiceCollection AddCatalogRepositories(this IServiceCollection services)
    {
        services.AddScoped<ISportRepository, SportRepository>();
        services.AddScoped<IFacilityRepository, FacilityRepository>();
        services.AddScoped<IFacilityCatalogRepository, FacilityCatalogRepository>();
        services.AddScoped<ICoachSportRepository, CoachSportRepository>();
        return services;
    }
}
