using System.Net.Mail;
using System.Text.RegularExpressions;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Users;

public sealed class UserService(IUserRepository users, ICurrentUserService currentUser) : IUserService
{
    public async Task<UserProfileResponse> CreateStaffAccountAsync(
        CreateStaffAccountRequest request,
        CancellationToken cancellationToken = default)
    {
        EnsureManagerAccess();
        ArgumentNullException.ThrowIfNull(request);

        var fullName = request.FullName?.Trim();
        if (string.IsNullOrWhiteSpace(fullName) || fullName.Length is < 2 or > 100)
            throw new ArgumentException("Họ tên phải từ 2 đến 100 ký tự.");

        var email = request.Email?.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(email) || email.Length > 100
            || !MailAddress.TryCreate(email, out var parsedEmail)
            || !string.Equals(parsedEmail.Address, email, StringComparison.OrdinalIgnoreCase)
            || !parsedEmail.Host.Contains('.', StringComparison.Ordinal))
            throw new ArgumentException("Email không hợp lệ.");
        if (await users.EmailInUseAsync(email, Guid.Empty, cancellationToken))
            throw new ConflictException("Email đã được sử dụng.");

        var roleName = request.Role?.Trim().ToLowerInvariant();
        if (roleName is not (RoleNames.Coach or RoleNames.Receptionist))
            throw new ArgumentException("Chỉ có thể tạo tài khoản Huấn luyện viên hoặc Lễ tân tại đây.");
        var role = await users.GetRoleByNameAsync(roleName, cancellationToken)
            ?? throw new NotFoundException("Vai trò chưa được khởi tạo trong database.");

        var phone = NormalizeOptional(request.PhoneNumber);
        if (phone is not null)
        {
            if (!Regex.IsMatch(phone, @"^\+?[0-9]{9,15}$"))
                throw new ArgumentException("Số điện thoại phải gồm 9 đến 15 chữ số.");
            if (await users.PhoneInUseAsync(phone, Guid.Empty, cancellationToken))
                throw new ConflictException("Số điện thoại đã được sử dụng.");
        }

        if (request.DateOfBirth is { } dateOfBirth && dateOfBirth.Date > DateTime.UtcNow.Date)
            throw new ArgumentException("Ngày sinh không thể nằm trong tương lai.");
        var gender = NormalizeOptional(request.Gender);
        if (gender is { Length: > 20 })
            throw new ArgumentException("Giới tính không được vượt quá 20 ký tự.");

        var user = new User
        {
            Id = Guid.NewGuid(),
            RoleId = role.Id,
            Role = role,
            FullName = fullName,
            Email = email,
            PhoneNumber = phone,
            PasswordHash = null,
            DateOfBirth = request.DateOfBirth?.Date,
            Gender = gender,
            Status = true,
            CreatedAt = DateTime.UtcNow
        };

        if (roleName == RoleNames.Coach)
        {
            user.Coach = new Coach
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                ExperienceYears = 0,
                Rating = 0m,
                Status = true
            };
            user.CoachProfile = new CoachProfile { UserId = user.Id, ExperienceYears = 0 };
        }

        await users.AddAsync(user, cancellationToken);
        return Map(user);
    }

    public async Task<UserProfileResponse> GetMyProfileAsync(CancellationToken cancellationToken = default)
    {
        var user = await GetCurrentUserAsync(cancellationToken);
        return Map(user);
    }

    public async Task<UserProfileResponse> UpdateMyProfileAsync(
        UpdateMyProfileRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var user = await GetCurrentUserAsync(cancellationToken);
        var fullName = request.FullName.Trim();
        if (string.IsNullOrWhiteSpace(fullName))
            throw new ArgumentException("Họ tên không được để trống.");

        if (request.EmailWasProvided)
        {
            var email = NormalizeEmail(request.Email);
            if (email is null)
                throw new ArgumentException("Email không được để trống.");
            try { _ = new System.Net.Mail.MailAddress(email); }
            catch (FormatException) { throw new ArgumentException("Email không hợp lệ."); }
            if (await users.EmailInUseAsync(email, user.Id, cancellationToken))
                throw new ConflictException("Email đã được sử dụng bởi tài khoản khác.");
            user.Email = email;
        }

        var phone = NormalizeOptional(request.PhoneNumber);
        if (request.PhoneNumberWasProvided)
        {
            if (phone is not null && await users.PhoneInUseAsync(phone, user.Id, cancellationToken))
                throw new ConflictException("Số điện thoại đã được sử dụng bởi tài khoản khác.");
        }

        if (request.DateOfBirth is { } dateOfBirth && dateOfBirth.Date > DateTime.UtcNow.Date)
            throw new ArgumentException("Ngày sinh không thể nằm trong tương lai.");

        var hasCoachFields = request.CoachSpecialtiesWasProvided
            || request.CoachCertificationsWasProvided
            || request.CoachExperienceYearsWasProvided
            || request.CoachBioWasProvided;
        var isCoach = string.Equals(user.Role?.Name, RoleNames.Coach, StringComparison.OrdinalIgnoreCase);
        if (hasCoachFields && !isCoach)
            throw new ForbiddenException("Chỉ huấn luyện viên mới được cập nhật hồ sơ chuyên môn.");
        if (request.CoachExperienceYears is < 0)
            throw new ArgumentException("Số năm kinh nghiệm không thể âm.");

        user.FullName = fullName;
        if (request.PhoneNumberWasProvided) user.PhoneNumber = phone;
        if (request.AvatarUrlWasProvided) user.AvatarUrl = NormalizeOptional(request.AvatarUrl);
        if (request.DateOfBirthWasProvided) user.DateOfBirth = request.DateOfBirth?.Date;
        if (request.GenderWasProvided) user.Gender = NormalizeOptional(request.Gender);
        if (request.EmergencyContactWasProvided) user.EmergencyContact = NormalizeOptional(request.EmergencyContact);
        if (request.AddressWasProvided) user.Address = NormalizeOptional(request.Address);
        if (request.TrainingGoalWasProvided) user.TrainingGoal = NormalizeAndValidateTrainingGoal(request.TrainingGoal);
        if (request.TrainingLevelWasProvided) user.TrainingLevel = NormalizeAndValidateTrainingLevel(request.TrainingLevel);

        if (isCoach && hasCoachFields)
        {
            user.CoachProfile ??= new CoachProfile { UserId = user.Id, ExperienceYears = 0 };
            user.Coach ??= new Coach { UserId = user.Id, ExperienceYears = 0, Rating = 0m, Status = user.Status };
            if (request.CoachSpecialtiesWasProvided)
            {
                user.CoachProfile.Specialties = NormalizeOptional(request.CoachSpecialties);
                user.Coach.Specialty = user.CoachProfile.Specialties;
            }
            if (request.CoachCertificationsWasProvided)
                user.CoachProfile.Certifications = NormalizeOptional(request.CoachCertifications);
            if (request.CoachExperienceYearsWasProvided)
            {
                var experienceYears = request.CoachExperienceYears ?? 0;
                user.CoachProfile.ExperienceYears = experienceYears;
                user.Coach.ExperienceYears = experienceYears;
            }
            if (request.CoachBioWasProvided)
            {
                user.CoachProfile.Bio = NormalizeOptional(request.CoachBio);
                user.Coach.Bio = user.CoachProfile.Bio;
            }
        }

        await users.SaveChangesAsync(cancellationToken);
        return Map(user);
    }

    public async Task<IReadOnlyList<UserProfileResponse>> GetDirectoryAsync(CancellationToken cancellationToken = default)
    {
        EnsureDirectoryAccess();
        var usersInDirectory = await users.GetDirectoryAsync(cancellationToken);
        return usersInDirectory.Select(Map).ToArray();
    }

    public async Task<UserProfileResponse> GetUserAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var actorId = RequireUserId();
        if (actorId != userId && !CanViewDirectory())
            throw new ForbiddenException("Không được phép xem hồ sơ người dùng khác.");

        var user = await users.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");
        return Map(user);
    }

    public async Task UpdateRoleAsync(Guid userId, UpdateUserRoleRequest request, CancellationToken cancellationToken = default)
    {
        EnsureManagerAccess();
        ArgumentNullException.ThrowIfNull(request);
        var normalizedRole = request.Role.Trim().ToLowerInvariant();
        if (!RoleNames.All.Contains(normalizedRole, StringComparer.Ordinal))
            throw new ArgumentException("Role không hợp lệ.");
        if (currentUser.UserId == userId && normalizedRole != RoleNames.CenterManager)
            throw new ConflictException("Quản lý không thể tự hạ quyền của chính mình.");

        var user = await users.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");
        var role = await users.GetRoleByNameAsync(normalizedRole, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy role trong hệ thống.");

        user.RoleId = role.Id;
        user.Role = role;
        if (normalizedRole == RoleNames.Coach)
        {
            user.Coach ??= new Coach { UserId = user.Id, ExperienceYears = 0, Rating = 0m, Status = user.Status };
            user.CoachProfile ??= new CoachProfile { UserId = user.Id, ExperienceYears = 0 };
        }

        await users.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateStatusAsync(Guid userId, UpdateUserStatusRequest request, CancellationToken cancellationToken = default)
    {
        EnsureManagerAccess();
        ArgumentNullException.ThrowIfNull(request);
        if (currentUser.UserId == userId && !request.IsActive)
            throw new ConflictException("Quản lý không thể tự khóa tài khoản của chính mình.");
        var user = await users.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");

        user.Status = request.IsActive;
        if (user.Coach is not null) user.Coach.Status = request.IsActive;
        await users.SaveChangesAsync(cancellationToken);
    }

    public async Task<UserProfileResponse> UpdateManagedUserProfileAsync(
        Guid userId,
        UpdateMyProfileRequest request,
        CancellationToken cancellationToken = default)
    {
        EnsureManagerAccess();
        ArgumentNullException.ThrowIfNull(request);

        var user = await users.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");
        var fullName = request.FullName?.Trim();
        if (string.IsNullOrWhiteSpace(fullName) || fullName.Length is < 2 or > 100)
            throw new ArgumentException("Họ tên phải từ 2 đến 100 ký tự.");

        if (request.EmailWasProvided)
        {
            var email = request.Email?.Trim().ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(email) || email.Length > 255
                || !MailAddress.TryCreate(email, out var parsedEmail)
                || !string.Equals(parsedEmail.Address, email, StringComparison.OrdinalIgnoreCase)
                || !parsedEmail.Host.Contains('.', StringComparison.Ordinal))
                throw new ArgumentException("Email hợp lệ là bắt buộc.");
            if (await users.EmailInUseAsync(email, user.Id, cancellationToken))
                throw new ConflictException("Email đã được sử dụng bởi tài khoản khác.");
            user.Email = email;
        }

        var phone = NormalizeOptional(request.PhoneNumber);
        if (request.PhoneNumberWasProvided)
        {
            if (phone is { Length: > 50 } || phone is not null && !Regex.IsMatch(phone, @"^\+?[0-9]{9,15}$"))
                throw new ArgumentException("Số điện thoại phải gồm 9 đến 15 chữ số.");
            if (phone is not null && await users.PhoneInUseAsync(phone, user.Id, cancellationToken))
                throw new ConflictException("Số điện thoại đã được sử dụng bởi tài khoản khác.");
            user.PhoneNumber = phone;
        }
        if (request.DateOfBirth is { } dob && dob.Date > DateTime.UtcNow.Date)
            throw new ArgumentException("Ngày sinh không thể nằm trong tương lai.");

        var gender = NormalizeOptional(request.Gender);
        if (request.GenderWasProvided && gender is { Length: > 30 })
            throw new ArgumentException("Giới tính không được vượt quá 30 ký tự.");
        if (request.CoachExperienceYears is < 0)
            throw new ArgumentException("Số năm kinh nghiệm không thể âm.");

        var hasCoachFields = request.CoachSpecialtiesWasProvided || request.CoachCertificationsWasProvided
            || request.CoachExperienceYearsWasProvided || request.CoachBioWasProvided;
        var isCoach = string.Equals(user.Role?.Name, RoleNames.Coach, StringComparison.OrdinalIgnoreCase);
        if (hasCoachFields && !isCoach)
            throw new ArgumentException("Chỉ hồ sơ Coach mới nhận thông tin chuyên môn.");

        user.FullName = fullName;
        if (request.AvatarUrlWasProvided) user.AvatarUrl = NormalizeOptional(request.AvatarUrl);
        if (request.DateOfBirthWasProvided) user.DateOfBirth = request.DateOfBirth?.Date;
        if (request.GenderWasProvided) user.Gender = gender;
        if (request.EmergencyContactWasProvided) user.EmergencyContact = NormalizeOptional(request.EmergencyContact);
        if (request.AddressWasProvided) user.Address = NormalizeOptional(request.Address);
        if (request.TrainingGoalWasProvided) user.TrainingGoal = NormalizeAndValidateTrainingGoal(request.TrainingGoal);
        if (request.TrainingLevelWasProvided) user.TrainingLevel = NormalizeAndValidateTrainingLevel(request.TrainingLevel);

        if (isCoach && hasCoachFields)
        {
            user.CoachProfile ??= new CoachProfile { UserId = user.Id, ExperienceYears = 0 };
            user.Coach ??= new Coach { UserId = user.Id, ExperienceYears = 0, Rating = 0m, Status = user.Status };
            if (request.CoachSpecialtiesWasProvided)
            {
                user.CoachProfile.Specialties = NormalizeOptional(request.CoachSpecialties);
                user.Coach.Specialty = user.CoachProfile.Specialties;
            }
            if (request.CoachCertificationsWasProvided)
                user.CoachProfile.Certifications = NormalizeOptional(request.CoachCertifications);
            if (request.CoachExperienceYearsWasProvided)
            {
                var experienceYears = request.CoachExperienceYears ?? 0;
                user.CoachProfile.ExperienceYears = experienceYears;
                user.Coach.ExperienceYears = experienceYears;
            }
            if (request.CoachBioWasProvided)
            {
                user.CoachProfile.Bio = NormalizeOptional(request.CoachBio);
                user.Coach.Bio = user.CoachProfile.Bio;
            }
        }

        await users.SaveChangesAsync(cancellationToken);
        return Map(user);
    }

    public Task DeactivateUserAsync(Guid userId, CancellationToken cancellationToken = default) =>
        UpdateStatusAsync(userId, new UpdateUserStatusRequest(IsActive: false), cancellationToken);

    private async Task<User> GetCurrentUserAsync(CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        return await users.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");
    }

    private Guid RequireUserId() => currentUser.UserId
        ?? throw new UnauthorizedAppException("Không xác định được tài khoản hiện tại.");

    private bool CanViewDirectory() => string.Equals(currentUser.Role, RoleNames.CenterManager, StringComparison.OrdinalIgnoreCase)
        || string.Equals(currentUser.Role, RoleNames.Receptionist, StringComparison.OrdinalIgnoreCase);

    private void EnsureDirectoryAccess()
    {
        if (!CanViewDirectory()) throw new ForbiddenException("Không có quyền xem danh sách người dùng.");
    }

    private void EnsureManagerAccess()
    {
        if (!string.Equals(currentUser.Role, RoleNames.CenterManager, StringComparison.OrdinalIgnoreCase))
            throw new ForbiddenException("Chỉ quản lý trung tâm được thực hiện thao tác này.");
    }

    private static string? NormalizeAndValidateTrainingGoal(string? value)
    {
        var trimmed = NormalizeOptional(value);
        if (trimmed is null) return null;

        var normalized = TrainingGoals.Normalize(trimmed);
        if (TrainingGoals.IsSupported(normalized))
            return normalized;

        var byLabel = TrainingGoals.All.FirstOrDefault(o =>
            string.Equals(o.Label, trimmed, StringComparison.OrdinalIgnoreCase));
        if (byLabel is not null)
            return byLabel.Value;

        throw new ArgumentException("Mục tiêu tập luyện phải được chọn từ danh sách cố định của hệ thống.");
    }

    private static string? NormalizeAndValidateTrainingLevel(string? value)
    {
        var trimmed = NormalizeOptional(value);
        if (trimmed is null) return null;

        var normalized = TrainingLevels.Normalize(trimmed);
        if (TrainingLevels.IsSupported(normalized))
            return normalized;

        var byLabel = TrainingLevels.All.FirstOrDefault(o =>
            string.Equals(o.Label, trimmed, StringComparison.OrdinalIgnoreCase));
        if (byLabel is not null)
            return byLabel.Value;

        throw new ArgumentException("Trình độ tập luyện phải được chọn từ danh sách cố định của hệ thống.");
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string? NormalizeEmail(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToLowerInvariant();

    private static UserProfileResponse Map(User user) => new(
        user.Id,
        user.FullName,
        user.Email,
        user.PhoneNumber,
        user.Role?.Name ?? string.Empty,
        user.Status,
        user.AvatarUrl,
        user.DateOfBirth,
        user.Gender,
        user.EmergencyContact,
        user.MemberCode,
        user.Address,
        user.TrainingGoal,
        user.TrainingLevel,
        user.CoachProfile?.Specialties,
        user.CoachProfile?.Certifications,
        user.CoachProfile?.ExperienceYears,
        user.CoachProfile?.Bio);
}
