using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Reports;

namespace SmartGym.Application;

public static partial class DependencyInjection
{
    public static IServiceCollection AddClassReportApplication(this IServiceCollection services)
    {
        services.AddScoped<IClassReportService, ClassReportService>();
        return services;
    }
}
