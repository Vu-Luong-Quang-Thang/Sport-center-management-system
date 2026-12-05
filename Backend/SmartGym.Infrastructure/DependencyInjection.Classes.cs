using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Classes;
using SmartGym.Infrastructure.Classes;

namespace SmartGym.Infrastructure;

public static partial class DependencyInjection
{
    public static IServiceCollection AddClassInfrastructure(this IServiceCollection services)
    {
        services.AddScoped<IClassSchedulingRepository, ClassSchedulingRepository>();
        services.AddScoped<ISchedulingReferenceReader, SchedulingReferenceReader>();
        services.AddScoped<IClassNotificationAndAuditWriter, ClassNotificationAndAuditWriter>();
        return services;
    }
}
