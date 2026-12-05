using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Enums;

namespace SmartGym.Api.Filters;

/// <summary>
/// Minimal API endpoint filter enforcing strict 4-role RBAC (<c>center_manager</c>, <c>receptionist</c>, <c>coach</c>, <c>member</c>)
/// with standardized <see cref="ProblemDetails"/> 401/403 responses.
/// </summary>
public sealed class RoleAuthorizationFilter : IEndpointFilter
{
    private readonly HashSet<UserRole> _allowedRoles;
    private readonly string[] _canonicalRoleNames;

    public RoleAuthorizationFilter(params UserRole[] allowedRoles)
    {
        if (allowedRoles is null || allowedRoles.Length == 0)
        {
            throw new ArgumentException("At least one allowed role must be specified.", nameof(allowedRoles));
        }

        _allowedRoles = new HashSet<UserRole>(allowedRoles);
        _canonicalRoleNames = _allowedRoles.Select(RoleNames.ToRoleName).ToArray();
    }

    public async ValueTask<object?> InvokeAsync(
        EndpointFilterInvocationContext context,
        EndpointFilterDelegate next)
    {
        var httpContext = context.HttpContext;

        if (httpContext.User.Identity?.IsAuthenticated != true)
        {
            const string unauthDetail = "Vui lòng đăng nhập để truy cập tài nguyên này.";
            var unauthProblem = new ProblemDetails
            {
                Status = StatusCodes.Status401Unauthorized,
                Title = "Unauthorized",
                Detail = unauthDetail,
                Instance = httpContext.Request.Path
            };
            unauthProblem.Extensions["message"] = unauthDetail;

            return Results.Json(unauthProblem, statusCode: StatusCodes.Status401Unauthorized);
        }

        var rawRole = httpContext.User.FindFirstValue(ClaimTypes.Role)
            ?? httpContext.User.FindFirstValue("role");

        if (!RoleNames.TryParseUserRole(rawRole, out var callerRole) ||
            !_allowedRoles.Contains(callerRole))
        {
            const string forbiddenDetail = "Bạn không có quyền truy cập chức năng này.";
            var forbiddenProblem = new ProblemDetails
            {
                Status = StatusCodes.Status403Forbidden,
                Title = "Forbidden",
                Detail = forbiddenDetail,
                Instance = httpContext.Request.Path
            };
            forbiddenProblem.Extensions["message"] = forbiddenDetail;
            forbiddenProblem.Extensions["requiredRoles"] = _canonicalRoleNames;

            return Results.Json(forbiddenProblem, statusCode: StatusCodes.Status403Forbidden);
        }

        return await next(context);
    }
}

public static class RoleAuthorizationFilterExtensions
{
    public static TBuilder RequireRoles<TBuilder>(
        this TBuilder builder,
        params UserRole[] allowedRoles)
        where TBuilder : IEndpointConventionBuilder
    {
        builder.RequireAuthorization();
        builder.AddEndpointFilter(new RoleAuthorizationFilter(allowedRoles));
        return builder;
    }
}
