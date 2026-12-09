using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Payments;
using SmartGym.Infrastructure.Payments;

namespace SmartGym.Infrastructure;

public static partial class DependencyInjection
{
    public static IServiceCollection AddFlow3Gateway(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<VnPayOptions>()
            .Bind(configuration.GetSection(VnPayOptions.SectionName))
            .ValidateOnStart();

        services.AddScoped<IOnlinePaymentGateway, VnPayGateway>();
        services.AddScoped<IAuditLogReader, AuditLogReader>();
        return services;
    }
}
