using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Users;

public sealed class UserService(IUserRepository users, ICurrentUserService currentUser) : IUserService
{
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

        var email = NormalizeEmail(request.Email);
        if (request.Email is not null && email is null)
            throw new ArgumentException("Email không được để trống.");
        if (email is not null)
        {
            try { _ = new System.Net.Mail.MailAddress(email); }
            catch (FormatException) { throw new ArgumentException("Email không hợp lệ."); }
            if (await users.EmailInUseAsync(email, user.Id, cancellationToken))
                throw new ConflictException("Email đã được sử dụng bởi tài khoản khác.");
        }

        var phone = NormalizeOptional(request.PhoneNumber);
        if (phone is not null && await users.PhoneInUseAsync(phone, user.Id, cancellationToken))
            throw new ConflictException("Số điện thoại đã được sử dụng bởi tài khoản khác.");

        if (request.DateOfBirth is { } dateOfBirth && dateOfBirth.Date > DateTime.UtcNow.Date)
            throw new ArgumentException("Ngày sinh không thể nằm trong tương lai.");

        var hasCoachFields = request.CoachSpecialties is not null
            || request.CoachCertifications is not null
            || request.CoachExperienceYears.HasValue
            || request.CoachBio is not null;
        var isCoach = string.Equals(user.Role?.Name, RoleNames.Coach, StringComparison.OrdinalIgnoreCase);
        if (hasCoachFields && !isCoach)
            throw new ForbiddenException("Chỉ huấn luyện viên mới được cập nhật hồ sơ chuyên môn.");
        if (request.CoachExperienceYears is < 0)
            throw new ArgumentException("Số năm kinh nghiệm không thể âm.");

        user.FullName = fullName;
        if (request.Email is not null) user.Email = email;
        if (request.PhoneNumber is not null) user.PhoneNumber = phone;
        if (request.AvatarUrl is not null) user.AvatarUrl = request.AvatarUrl.Trim();
        if (request.DateOfBirth.HasValue) user.DateOfBirth = request.DateOfBirth.Value;
        if (request.Gender is not null) user.Gender = NormalizeOptional(request.Gender);
        if (request.EmergencyContact is not null) user.EmergencyContact = NormalizeOptional(request.EmergencyContact);
        if (request.Address is not null) user.Address = NormalizeOptional(request.Address);
        if (request.TrainingGoal is not null) user.TrainingGoal = NormalizeOptional(request.TrainingGoal);
        if (request.TrainingLevel is not null) user.TrainingLevel = NormalizeOptional(request.TrainingLevel);

        if (isCoach && hasCoachFields)
        {
            user.CoachProfile ??= new CoachProfile { UserId = user.Id, ExperienceYears = 0 };
            user.Coach ??= new Coach { Id = Guid.Empty, UserId = user.Id, ExperienceYears = 0, Rating = 0m, Status = user.Status };
            if (request.CoachSpecialties is not null)
            {
                user.CoachProfile.Specialties = NormalizeOptional(request.CoachSpecialties);
                user.Coach.Specialty = user.CoachProfile.Specialties;
            }
            if (request.CoachCertifications is not null)
                user.CoachProfile.Certifications = NormalizeOptional(request.CoachCertifications);
            if (request.CoachExperienceYears.HasValue)
            {
                user.CoachProfile.ExperienceYears = request.CoachExperienceYears.Value;
                user.Coach.ExperienceYears = request.CoachExperienceYears.Value;
            }
            if (request.CoachBio is not null)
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
            user.Coach ??= new Coach { Id = Guid.Empty, UserId = user.Id, ExperienceYears = 0, Rating = 0m, Status = user.Status };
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
