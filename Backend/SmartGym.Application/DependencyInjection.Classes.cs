using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using SmartGym.Application.Classes;

namespace SmartGym.Application;

public static partial class DependencyInjection
{
    public static IServiceCollection AddClassApplication(this IServiceCollection services)
    {
        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<ClassSchedulePolicy>();
        services.AddScoped<IClassService, ClassService>();
        return services;
    }
}
