using Microsoft.OpenApi.Models;

namespace SmartGym.Api.Extensions;

public static class SwaggerExtensions
{
    public static IServiceCollection AddSmartGymSwagger(this IServiceCollection services)
    {
        services.AddEndpointsApiExplorer();
        services.AddSwaggerGen(options =>
        {
            options.SwaggerDoc("v1", new OpenApiInfo
            {
                Title = "Sports Center Management System API",
                Version = "v1",
                Description = "ASP.NET Core Web API (.NET 10, Clean Architecture, EF Core 8, PostgreSQL)"
            });

            var securityScheme = new OpenApiSecurityScheme
            {
                Name = "Authorization",
                Description = "Enter JWT Bearer token (example: Bearer eyJhbGciOiJIUzI1NiIs...)",
                In = ParameterLocation.Header,
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            };

            options.AddSecurityDefinition("Bearer", securityScheme);
            options.AddSecurityRequirement(new OpenApiSecurityRequirement
            {
                { securityScheme, Array.Empty<string>() }
            });
        });

        return services;
    }
}
