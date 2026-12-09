using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Reports;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Infrastructure;

public static partial class DependencyInjection
{
    public static IServiceCollection AddMemberRevenueReportInfrastructure(this IServiceCollection services)
    {
        services.AddScoped<IMemberRevenueReportRepository, MemberRevenueReportRepository>();
        services.AddSingleton<IMemberRevenueReportExporter, MemberRevenueReportExporter>();
        return services;
    }
}
