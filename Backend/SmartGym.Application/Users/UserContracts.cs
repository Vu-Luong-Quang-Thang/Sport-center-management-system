using System.Text.Json.Serialization;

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

public sealed class UpdateMyProfileRequest
{
    private bool _emailWasProvided;
    private bool _phoneNumberWasProvided;
    private bool _avatarUrlWasProvided;
    private bool _dateOfBirthWasProvided;
    private bool _genderWasProvided;
    private bool _emergencyContactWasProvided;
    private bool _addressWasProvided;
    private bool _trainingGoalWasProvided;
    private bool _trainingLevelWasProvided;
    private bool _coachSpecialtiesWasProvided;
    private bool _coachCertificationsWasProvided;
    private bool _coachExperienceYearsWasProvided;
    private bool _coachBioWasProvided;

    public UpdateMyProfileRequest()
    {
    }

    // Kept for existing application/test callers. Null constructor arguments mean "not supplied";
    // JSON property setters below distinguish an omitted field from an explicit null.
    public UpdateMyProfileRequest(
        string fullName,
        string? email,
        string? phoneNumber,
        string? avatarUrl,
        DateTime? dateOfBirth,
        string? gender,
        string? emergencyContact,
        string? address,
        string? trainingGoal,
        string? trainingLevel,
        string? coachSpecialties,
        string? coachCertifications,
        int? coachExperienceYears,
        string? coachBio)
    {
        FullName = fullName;
        if (email is not null) Email = email;
        if (phoneNumber is not null) PhoneNumber = phoneNumber;
        if (avatarUrl is not null) AvatarUrl = avatarUrl;
        if (dateOfBirth.HasValue) DateOfBirth = dateOfBirth;
        if (gender is not null) Gender = gender;
        if (emergencyContact is not null) EmergencyContact = emergencyContact;
        if (address is not null) Address = address;
        if (trainingGoal is not null) TrainingGoal = trainingGoal;
        if (trainingLevel is not null) TrainingLevel = trainingLevel;
        if (coachSpecialties is not null) CoachSpecialties = coachSpecialties;
        if (coachCertifications is not null) CoachCertifications = coachCertifications;
        if (coachExperienceYears.HasValue) CoachExperienceYears = coachExperienceYears;
        if (coachBio is not null) CoachBio = coachBio;
    }

    public string FullName { get; init; } = string.Empty;
    public string? Email { get => _email; init { _email = value; _emailWasProvided = true; } }
    private string? _email;
    [JsonIgnore] public bool EmailWasProvided => _emailWasProvided;

    public string? PhoneNumber { get => _phoneNumber; init { _phoneNumber = value; _phoneNumberWasProvided = true; } }
    private string? _phoneNumber;
    [JsonIgnore] public bool PhoneNumberWasProvided => _phoneNumberWasProvided;

    public string? AvatarUrl { get => _avatarUrl; init { _avatarUrl = value; _avatarUrlWasProvided = true; } }
    private string? _avatarUrl;
    [JsonIgnore] public bool AvatarUrlWasProvided => _avatarUrlWasProvided;

    public DateTime? DateOfBirth { get => _dateOfBirth; init { _dateOfBirth = value; _dateOfBirthWasProvided = true; } }
    private DateTime? _dateOfBirth;
    [JsonIgnore] public bool DateOfBirthWasProvided => _dateOfBirthWasProvided;

    public string? Gender { get => _gender; init { _gender = value; _genderWasProvided = true; } }
    private string? _gender;
    [JsonIgnore] public bool GenderWasProvided => _genderWasProvided;

    public string? EmergencyContact { get => _emergencyContact; init { _emergencyContact = value; _emergencyContactWasProvided = true; } }
    private string? _emergencyContact;
    [JsonIgnore] public bool EmergencyContactWasProvided => _emergencyContactWasProvided;

    public string? Address { get => _address; init { _address = value; _addressWasProvided = true; } }
    private string? _address;
    [JsonIgnore] public bool AddressWasProvided => _addressWasProvided;

    public string? TrainingGoal { get => _trainingGoal; init { _trainingGoal = value; _trainingGoalWasProvided = true; } }
    private string? _trainingGoal;
    [JsonIgnore] public bool TrainingGoalWasProvided => _trainingGoalWasProvided;

    public string? TrainingLevel { get => _trainingLevel; init { _trainingLevel = value; _trainingLevelWasProvided = true; } }
    private string? _trainingLevel;
    [JsonIgnore] public bool TrainingLevelWasProvided => _trainingLevelWasProvided;

    public string? CoachSpecialties { get => _coachSpecialties; init { _coachSpecialties = value; _coachSpecialtiesWasProvided = true; } }
    private string? _coachSpecialties;
    [JsonIgnore] public bool CoachSpecialtiesWasProvided => _coachSpecialtiesWasProvided;

    public string? CoachCertifications { get => _coachCertifications; init { _coachCertifications = value; _coachCertificationsWasProvided = true; } }
    private string? _coachCertifications;
    [JsonIgnore] public bool CoachCertificationsWasProvided => _coachCertificationsWasProvided;

    public int? CoachExperienceYears { get => _coachExperienceYears; init { _coachExperienceYears = value; _coachExperienceYearsWasProvided = true; } }
    private int? _coachExperienceYears;
    [JsonIgnore] public bool CoachExperienceYearsWasProvided => _coachExperienceYearsWasProvided;

    public string? CoachBio { get => _coachBio; init { _coachBio = value; _coachBioWasProvided = true; } }
    private string? _coachBio;
    [JsonIgnore] public bool CoachBioWasProvided => _coachBioWasProvided;
}

public sealed record UpdateUserRoleRequest(string Role);

public sealed record UpdateUserStatusRequest(bool IsActive);

public sealed record CreateStaffAccountRequest(
    string FullName,
    string Email,
    string Role,
    string? PhoneNumber = null,
    DateTime? DateOfBirth = null,
    string? Gender = null);
