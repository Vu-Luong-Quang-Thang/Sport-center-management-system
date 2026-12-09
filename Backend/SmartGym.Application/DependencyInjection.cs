using Microsoft.Extensions.DependencyInjection;

namespace SmartGym.Application;

/// <summary>
/// Central entry point for Application layer service registrations.
/// Declared <c>partial</c> so each business module can register its services in a dedicated file if needed.
/// </summary>
public static partial class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddAuthApplication();
        services.AddUserServices();
        services.AddPackageServices();
        services.AddCatalogServices();
        services.AddClassApplication();
        services.AddBookingApplication();
        services.AddPaymentApplication();
        services.AddMemberRevenueReportApplication();
        services.AddClassReportApplication();
        return services;
    }
}
