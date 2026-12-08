using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Reports;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Infrastructure;

public static partial class DependencyInjection
{
    public static IServiceCollection AddBookingReports(this IServiceCollection services) =>
        services.AddScoped<IBookingReportReader, BookingReportReader>();
}
