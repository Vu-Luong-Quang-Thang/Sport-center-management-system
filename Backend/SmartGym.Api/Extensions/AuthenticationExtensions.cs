using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

namespace SmartGym.Api.Extensions;

public static class AuthenticationExtensions
{
    public static IServiceCollection AddSmartGymAuthentication(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var configuredSecret = configuration["Jwt:Secret"];
        var signingKey = string.IsNullOrWhiteSpace(configuredSecret)
            || configuredSecret.StartsWith("CHANGE_ME", StringComparison.OrdinalIgnoreCase)
            ? null
            : new SymmetricSecurityKey(Encoding.UTF8.GetBytes(configuredSecret));
        var issuer = configuration["Jwt:Issuer"];
        var audience = configuration["Jwt:Audience"];

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = signingKey,
                    RequireSignedTokens = true,
                    ValidateIssuer = !string.IsNullOrWhiteSpace(issuer),
                    ValidIssuer = issuer,
                    ValidateAudience = !string.IsNullOrWhiteSpace(audience),
                    ValidAudience = audience,
                    ValidateLifetime = true,
                    NameClaimType = ClaimTypes.NameIdentifier,
                    RoleClaimType = ClaimTypes.Role
                };
            });

        return services;
    }
}
