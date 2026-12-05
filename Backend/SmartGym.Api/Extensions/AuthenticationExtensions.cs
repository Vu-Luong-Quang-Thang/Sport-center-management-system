using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using SmartGym.Infrastructure.Authentication;

namespace SmartGym.Api.Extensions;

public static class AuthenticationExtensions
{
    public static IServiceCollection AddSmartGymAuthentication(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var jwtOptions = configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();
        jwtOptions.EnsureValid();

        var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.Secret));

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = TokenService.BuildValidationParameters(jwtOptions, signingKey);
                options.Events = new JwtBearerEvents
                {
                    OnChallenge = async context =>
                    {
                        context.HandleResponse();
                        context.Response.StatusCode = StatusCodes.Status401Unauthorized;

                        const string detail = "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.";
                        var problem = new ProblemDetails
                        {
                            Status = StatusCodes.Status401Unauthorized,
                            Title = "Unauthorized",
                            Detail = detail,
                            Instance = context.Request.Path
                        };
                        problem.Extensions["message"] = detail;

                        await context.Response.WriteAsJsonAsync(problem, context.HttpContext.RequestAborted);
                    },
                    OnForbidden = async context =>
                    {
                        context.Response.StatusCode = StatusCodes.Status403Forbidden;

                        const string detail = "Bạn không có quyền truy cập chức năng này.";
                        var problem = new ProblemDetails
                        {
                            Status = StatusCodes.Status403Forbidden,
                            Title = "Forbidden",
                            Detail = detail,
                            Instance = context.Request.Path
                        };
                        problem.Extensions["message"] = detail;

                        await context.Response.WriteAsJsonAsync(problem, context.HttpContext.RequestAborted);
                    }
                };
            });

        return services;
    }
}
