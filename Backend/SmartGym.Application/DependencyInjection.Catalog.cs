using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Facilities;
using SmartGym.Application.Sports;

namespace SmartGym.Application;

public static partial class DependencyInjection
{
    private static IServiceCollection AddCatalogServices(this IServiceCollection services)
    {
        services.AddScoped<ISportService, SportService>();
        services.AddScoped<IFacilityService, FacilityService>();
        services.AddScoped<IFacilityCatalogService, FacilityCatalogService>();
        services.AddScoped<ICoachSportService, CoachSportService>();
        return services;
    }
}
