using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Reports;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Infrastructure;

public static partial class DependencyInjection
{
    public static IServiceCollection AddClassReports(this IServiceCollection services)
    {
        services.AddScoped<IClassReportReader, ClassReportReader>();
        services.AddScoped<IClassReportRepository, ClassReportReader>();
        services.AddSingleton<IClassReportExporter, ClassReportExporter>();
        return services;
    }
}
