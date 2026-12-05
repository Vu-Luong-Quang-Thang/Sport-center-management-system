using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Enums;

namespace SmartGym.Api.Security;

/// <summary>
/// Named authorization policy identifiers covering the 4 canonical roles
/// (<c>center_manager</c>, <c>receptionist</c>, <c>coach</c>, <c>member</c>).
/// </summary>
public static class AuthorizationPolicies
{
    public const string CenterManagerOnly = "CenterManagerOnly";
    public const string ReceptionistOnly = "ReceptionistOnly";
    public const string CoachOnly = "CoachOnly";
    public const string MemberOnly = "MemberOnly";
    public const string FrontDeskOrManager = "FrontDeskOrManager";
    public const string StaffOnly = "StaffOnly";

    public static IServiceCollection AddSmartGymAuthorization(this IServiceCollection services)
    {
        services.AddSingleton<IAuthorizationHandler, CanonicalRoleAuthorizationHandler>();

        services.AddAuthorizationBuilder()
            .AddPolicy(CenterManagerOnly, policy =>
                policy.RequireAuthenticatedUser()
                    .AddRequirements(new CanonicalRoleRequirement(UserRole.CenterManager)))
            .AddPolicy(ReceptionistOnly, policy =>
                policy.RequireAuthenticatedUser()
                    .AddRequirements(new CanonicalRoleRequirement(UserRole.Receptionist)))
            .AddPolicy(CoachOnly, policy =>
                policy.RequireAuthenticatedUser()
                    .AddRequirements(new CanonicalRoleRequirement(UserRole.Coach)))
            .AddPolicy(MemberOnly, policy =>
                policy.RequireAuthenticatedUser()
                    .AddRequirements(new CanonicalRoleRequirement(UserRole.Member)))
            .AddPolicy(FrontDeskOrManager, policy =>
                policy.RequireAuthenticatedUser()
                    .AddRequirements(new CanonicalRoleRequirement(UserRole.CenterManager, UserRole.Receptionist)))
            .AddPolicy(StaffOnly, policy =>
                policy.RequireAuthenticatedUser()
                    .AddRequirements(new CanonicalRoleRequirement(
                        UserRole.CenterManager,
                        UserRole.Receptionist,
                        UserRole.Coach)));

        return services;
    }
}

public sealed class CanonicalRoleRequirement(params UserRole[] allowedRoles) : IAuthorizationRequirement
{
    public IReadOnlySet<UserRole> AllowedRoles { get; } = new HashSet<UserRole>(allowedRoles);
}

public sealed class CanonicalRoleAuthorizationHandler : AuthorizationHandler<CanonicalRoleRequirement>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        CanonicalRoleRequirement requirement)
    {
        if (context.User.Identity?.IsAuthenticated != true)
        {
            return Task.CompletedTask;
        }

        var roleClaims = context.User.FindAll(ClaimTypes.Role)
            .Select(c => c.Value)
            .Concat(context.User.FindAll("role").Select(c => c.Value));

        foreach (var rawRole in roleClaims)
        {
            if (RoleNames.TryParseUserRole(rawRole, out var parsedRole) &&
                requirement.AllowedRoles.Contains(parsedRole))
            {
                context.Succeed(requirement);
                break;
            }
        }

        return Task.CompletedTask;
    }
}
