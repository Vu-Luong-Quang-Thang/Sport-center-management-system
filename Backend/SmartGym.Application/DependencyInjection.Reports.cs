using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Reports;

namespace SmartGym.Application;

public static partial class DependencyInjection
{
    public static IServiceCollection AddMemberRevenueReportApplication(this IServiceCollection services)
    {
        services.AddScoped<IMemberRevenueReportService, MemberRevenueReportService>();
        return services;
    }
}
