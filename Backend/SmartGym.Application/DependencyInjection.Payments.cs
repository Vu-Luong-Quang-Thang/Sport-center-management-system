using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Payments;

namespace SmartGym.Application;

public static partial class DependencyInjection
{
    public static IServiceCollection AddPaymentApplication(this IServiceCollection services) =>
        services.AddScoped<IPaymentService, PaymentService>();
}

