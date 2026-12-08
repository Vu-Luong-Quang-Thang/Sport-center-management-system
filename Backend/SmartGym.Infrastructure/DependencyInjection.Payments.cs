using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Payments;
using SmartGym.Infrastructure.Payments;

namespace SmartGym.Infrastructure;

public static partial class DependencyInjection
{
    public static IServiceCollection AddPaymentInfrastructure(this IServiceCollection services) =>
        services.AddScoped<IPaymentRepository, PaymentRepository>();
}

