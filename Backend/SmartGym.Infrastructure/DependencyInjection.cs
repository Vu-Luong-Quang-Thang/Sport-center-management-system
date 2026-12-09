using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartGym.Application.Abstractions.Email;
using SmartGym.Infrastructure.Email;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure;

/// <summary>
/// Central entry point for Infrastructure layer registrations (PostgreSQL EF Core, Auth, Email, Repositories).
/// Declared <c>partial</c> so each module can add a <c>DependencyInjection.&lt;Module&gt;.cs</c> file cleanly without merge conflicts.
/// </summary>
public static partial class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                "ConnectionStrings:DefaultConnection is required. Configure it via appsettings.Development.json or dotnet user-secrets.");
        }

        services.AddDbContext<SmartGymDbContext>(options =>
            options.UseNpgsql(connectionString));

        services.AddAuthInfrastructure(configuration);
        services.Configure<SmtpOptions>(configuration.GetSection(SmtpOptions.SectionName));
        services.AddScoped<IEmailService, SmtpEmailService>();
        services.AddUserRepositories();
        services.AddPackageRepositories();
        services.AddCatalogRepositories();
        services.AddClassInfrastructure();
        services.AddPaymentInfrastructure();
        services.AddBookingReports();
        services.AddFlow3Gateway(configuration);
        services.AddMemberRevenueReportInfrastructure();
        services.AddClassReports();

        return services.AddBookingInfrastructure();
    }
}
