namespace SmartGym.Domain.Enums;

/// <summary>
/// System-wide RBAC actors for the Sports Center Management System.
/// </summary>
public enum UserRole
{
    CenterManager,
    Receptionist,
    Coach,
    Member
}

/// <summary>
/// Logical account status for user lifecycle management.
/// </summary>
public enum UserStatus
{
    Active,
    Inactive,
    Suspended
}
