namespace SmartGym.Application.Users;

public sealed record UserProfileResponse(
    Guid Id,
    string FullName,
    string? Email,
    string? PhoneNumber,
    string Role,
    bool IsActive,
    string? AvatarUrl,
    DateTime? DateOfBirth,
    string? Gender,
    string? EmergencyContact,
    string? MemberCode,
    string? Address,
    string? TrainingGoal,
    string? TrainingLevel,
    string? CoachSpecialties,
    string? CoachCertifications,
    int? CoachExperienceYears,
    string? CoachBio);

public sealed record UpdateMyProfileRequest(
    string FullName,
    string? Email,
    string? PhoneNumber,
    string? AvatarUrl,
    DateTime? DateOfBirth,
    string? Gender,
    string? EmergencyContact,
    string? Address,
    string? TrainingGoal,
    string? TrainingLevel,
    string? CoachSpecialties,
    string? CoachCertifications,
    int? CoachExperienceYears,
    string? CoachBio);

public sealed record UpdateUserRoleRequest(string Role);

public sealed record UpdateUserStatusRequest(bool IsActive);
