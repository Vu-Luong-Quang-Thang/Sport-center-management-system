using SmartGym.Domain.Enums;

namespace SmartGym.Domain.Constants;

/// <summary>
/// Canonical role identifiers stored in <c>public.roles.name</c> and JWT role claims.
/// </summary>
public static class RoleNames
{
    public const string CenterManager = "center_manager";
    public const string Receptionist = "receptionist";
    public const string Coach = "coach";
    public const string Member = "member";

    public static readonly string[] All =
    [
        CenterManager,
        Receptionist,
        Coach,
        Member
    ];

    public static string ToRoleName(UserRole role) => role switch
    {
        UserRole.CenterManager => CenterManager,
        UserRole.Receptionist => Receptionist,
        UserRole.Coach => Coach,
        UserRole.Member => Member,
        _ => throw new ArgumentOutOfRangeException(nameof(role), role, "Unsupported user role.")
    };

    public static bool TryParseUserRole(string? rawRole, out UserRole role)
    {
        role = default;
        if (string.IsNullOrWhiteSpace(rawRole))
        {
            return false;
        }

        var normalized = rawRole
            .Trim()
            .ToLowerInvariant()
            .Replace("_", string.Empty)
            .Replace("-", string.Empty)
            .Replace(" ", string.Empty);

        switch (normalized)
        {
            case "centermanager" or "manager" or "admin":
                role = UserRole.CenterManager;
                return true;
            case "receptionist" or "reception" or "staff":
                role = UserRole.Receptionist;
                return true;
            case "coach" or "trainer" or "pt":
                role = UserRole.Coach;
                return true;
            case "member" or "customer" or "user":
                role = UserRole.Member;
                return true;
            default:
                return false;
        }
    }
}
