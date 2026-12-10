using System.Text.RegularExpressions;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Common;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Domain.Enums;

namespace SmartGym.Application.Auth;

public sealed partial class AuthService(
    IAuthUserRepository authUserRepository,
    IPasswordHasher passwordHasher,
    ITokenService tokenService,
    ICurrentUserService currentUserService,
    IGoogleIdTokenValidator googleIdTokenValidator) : IAuthService
{
    public async Task<AuthResponse> RegisterAsync(
        RegisterRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var fullName = request.FullName?.Trim() ?? string.Empty;
        if (fullName.Length is < 2 or > 100)
        {
            throw new DomainException("Họ và tên phải từ 2 đến 100 ký tự.");
        }

        var normalizedEmail = CredentialValidator.NormalizeAndValidateEmail(request.Email);
        CredentialValidator.ValidatePasswordStrength(request.Password);

        var normalizedPhone = NormalizeAndValidatePhone(request.PhoneNumber);
        var normalizedGender = NormalizeOptionalGender(request.Gender);
        var normalizedDob = NormalizeAndValidateDateOfBirth(request.DateOfBirth);
        var targetRoleName = ResolveTargetRegistrationRole(request.RoleName);

        if (await authUserRepository.EmailExistsAsync(normalizedEmail, cancellationToken))
        {
            throw new ConflictException("Email này đã được đăng ký.");
        }

        if (normalizedPhone is not null &&
            await authUserRepository.PhoneNumberExistsAsync(normalizedPhone, cancellationToken))
        {
            throw new ConflictException("Số điện thoại này đã được đăng ký.");
        }

        var role = await authUserRepository.GetRoleByNameAsync(targetRoleName, cancellationToken)
            ?? throw new NotFoundException($"Vai trò '{targetRoleName}' chưa được khởi tạo trong hệ thống.");

        var userId = Guid.NewGuid();
        var user = new User
        {
            Id = userId,
            RoleId = role.Id,
            Role = role,
            FullName = fullName,
            Email = normalizedEmail,
            PhoneNumber = normalizedPhone,
            PasswordHash = passwordHasher.Hash(request.Password),
            Gender = normalizedGender,
            DateOfBirth = normalizedDob,
            MemberCode = targetRoleName == RoleNames.Member
                ? $"MB-{userId.ToString("N")[..8].ToUpperInvariant()}"
                : null,
            Status = true,
            CreatedAt = DateTime.UtcNow
        };

        Dictionary<string, string>? extraClaims = null;
        if (targetRoleName == RoleNames.Coach)
        {
            var coachId = Guid.NewGuid();
            user.Coach = new Coach
            {
                Id = coachId,
                UserId = userId,
                ExperienceYears = 0,
                Rating = 0m,
                Status = true
            };
            user.CoachProfile = new CoachProfile
            {
                UserId = userId,
                ExperienceYears = 0
            };
            extraClaims = new Dictionary<string, string>(StringComparer.Ordinal)
            {
                ["coach_id"] = coachId.ToString()
            };
        }

        await authUserRepository.AddUserAsync(user, cancellationToken);

        var generatedToken = tokenService.CreateToken(user, targetRoleName, extraClaims);
        return new AuthResponse(
            generatedToken.AccessToken,
            generatedToken.ExpiresAtUtc,
            MapSummary(user, targetRoleName));
    }

    public async Task<AuthResponse> LoginAsync(
        LoginRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrEmpty(request.Password))
        {
            throw new DomainException("Vui lòng nhập đầy đủ email và mật khẩu.");
        }

        var user = await authUserRepository.GetByEmailWithRoleAsync(email, cancellationToken);
        if (user is null || !passwordHasher.Verify(request.Password, user.PasswordHash))
        {
            throw new UnauthorizedAppException("Email hoặc mật khẩu không chính xác.");
        }

        if (!user.Status)
        {
            throw new ForbiddenException("Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.");
        }

        var canonicalRole = ResolveCanonicalRoleName(user.Role?.Name);
        Dictionary<string, string>? extraClaims = null;

        if (canonicalRole == RoleNames.Coach)
        {
            var coachId = await authUserRepository.FindCoachIdByUserIdAsync(user.Id, cancellationToken);
            if (coachId.HasValue)
            {
                extraClaims = new Dictionary<string, string>(StringComparer.Ordinal)
                {
                    ["coach_id"] = coachId.Value.ToString()
                };
            }
        }

        var generatedToken = tokenService.CreateToken(user, canonicalRole, extraClaims);
        return new AuthResponse(
            generatedToken.AccessToken,
            generatedToken.ExpiresAtUtc,
            MapSummary(user, canonicalRole));
    }

    public async Task<AuthUserSummary> GetCurrentUserAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            throw new UnauthorizedAppException("Phiên đăng nhập không hợp lệ.");
        }

        var user = await authUserRepository.GetByIdWithRoleAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy thông tin người dùng.");

        if (!user.Status)
        {
            throw new ForbiddenException("Tài khoản đã bị vô hiệu hóa.");
        }

        var canonicalRole = ResolveCanonicalRoleName(user.Role?.Name);
        return MapSummary(user, canonicalRole);
    }

    public async Task<AuthResponse> LoginWithGoogleAsync(
        GoogleLoginRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var credential = request.Credential?.Trim() ?? string.Empty;
        if (credential.Length is 0 or > 16_384)
            throw new DomainException("Google credential không hợp lệ.");

        if (!googleIdTokenValidator.IsConfigured)
            throw new GoogleSignInNotConfiguredException();

        var identity = await googleIdTokenValidator.ValidateAsync(credential, cancellationToken);
        if (identity is null || !identity.EmailVerified || string.IsNullOrWhiteSpace(identity.Subject))
            throw new UnauthorizedAppException("Google credential không hợp lệ hoặc email chưa được xác minh.");

        var email = CredentialValidator.NormalizeAndValidateEmail(identity.Email);
        var user = await authUserRepository.GetByEmailWithRoleAsync(email, cancellationToken)
            ?? throw new UnauthorizedAppException("Email Google chưa được liên kết với tài khoản trong hệ thống.");

        if (!user.Status)
            throw new ForbiddenException("Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.");

        var canonicalRole = ResolveCanonicalRoleName(user.Role?.Name);
        Dictionary<string, string>? extraClaims = null;
        if (canonicalRole == RoleNames.Coach)
        {
            var coachId = await authUserRepository.FindCoachIdByUserIdAsync(user.Id, cancellationToken);
            if (coachId.HasValue)
            {
                extraClaims = new Dictionary<string, string>(StringComparer.Ordinal)
                {
                    ["coach_id"] = coachId.Value.ToString()
                };
            }
        }

        var generatedToken = tokenService.CreateToken(user, canonicalRole, extraClaims);
        return new AuthResponse(
            generatedToken.AccessToken,
            generatedToken.ExpiresAtUtc,
            MapSummary(user, canonicalRole));
    }

    public async Task<AuthResponse> RegisterWithGoogleAsync(
        GoogleRegisterRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var identity = await ValidateGoogleCredentialAsync(request.Credential, cancellationToken);
        var email = CredentialValidator.NormalizeAndValidateEmail(identity.Email);
        if (await authUserRepository.EmailExistsAsync(email, cancellationToken))
        {
            throw new ConflictException("Email này đã có tài khoản. Hãy đăng nhập bằng Google.");
        }

        var fullName = identity.Name?.Trim();
        if (string.IsNullOrWhiteSpace(fullName))
        {
            var emailName = email[..email.IndexOf('@')];
            fullName = Regex.Replace(emailName, @"[._+-]+", " ").Trim();
        }

        if (fullName.Length is < 2 or > 100)
        {
            throw new DomainException("Google không cung cấp họ tên hợp lệ cho tài khoản.");
        }

        var role = await authUserRepository.GetRoleByNameAsync(RoleNames.Member, cancellationToken)
            ?? throw new NotFoundException("Vai trò hội viên chưa được khởi tạo trong hệ thống.");
        var userId = Guid.NewGuid();
        var user = new User
        {
            Id = userId,
            RoleId = role.Id,
            Role = role,
            FullName = fullName,
            Email = email,
            PasswordHash = null,
            MemberCode = $"MB-{userId.ToString("N")[..8].ToUpperInvariant()}",
            Status = true,
            CreatedAt = DateTime.UtcNow
        };

        await authUserRepository.AddUserAsync(user, cancellationToken);

        var generatedToken = tokenService.CreateToken(user, RoleNames.Member);
        return new AuthResponse(
            generatedToken.AccessToken,
            generatedToken.ExpiresAtUtc,
            MapSummary(user, RoleNames.Member));
    }

    private async Task<GoogleIdentity> ValidateGoogleCredentialAsync(
        string? rawCredential,
        CancellationToken cancellationToken)
    {
        var credential = rawCredential?.Trim() ?? string.Empty;
        if (credential.Length is 0 or > 16_384)
        {
            throw new DomainException("Google credential không hợp lệ.");
        }

        if (!googleIdTokenValidator.IsConfigured)
        {
            throw new GoogleSignInNotConfiguredException();
        }

        var identity = await googleIdTokenValidator.ValidateAsync(credential, cancellationToken);
        if (identity is null
            || !identity.EmailVerified
            || string.IsNullOrWhiteSpace(identity.Subject))
        {
            throw new UnauthorizedAppException("Google credential không hợp lệ hoặc email chưa được xác minh.");
        }

        return identity;
    }

    private string ResolveTargetRegistrationRole(string? requestedRoleName)
    {
        if (string.IsNullOrWhiteSpace(requestedRoleName))
        {
            return RoleNames.Member;
        }

        if (!RoleNames.TryParseUserRole(requestedRoleName, out var parsedRole))
        {
            throw new DomainException($"Vai trò '{requestedRoleName}' không hợp lệ.");
        }

        var canonicalRole = RoleNames.ToRoleName(parsedRole);
        if (canonicalRole == RoleNames.Member)
        {
            return RoleNames.Member;
        }

        var isCallerCenterManager = currentUserService.IsAuthenticated
            && RoleNames.TryParseUserRole(currentUserService.Role, out var callerRole)
            && callerRole == UserRole.CenterManager;

        if (!isCallerCenterManager)
        {
            throw new ForbiddenException("Chỉ Quản lý trung tâm mới được phép tạo tài khoản nhân sự.");
        }

        return canonicalRole;
    }

    private static string ResolveCanonicalRoleName(string? rawRoleName) =>
        RoleNames.TryParseUserRole(rawRoleName, out var parsedRole)
            ? RoleNames.ToRoleName(parsedRole)
            : RoleNames.Member;

    private static AuthUserSummary MapSummary(User user, string canonicalRole) =>
        new(
            user.Id,
            user.FullName,
            user.Email ?? string.Empty,
            user.PhoneNumber,
            canonicalRole,
            user.MemberCode,
            user.AvatarUrl);

    private static string? NormalizeAndValidatePhone(string? rawPhone)
    {
        if (string.IsNullOrWhiteSpace(rawPhone))
        {
            return null;
        }

        var cleaned = rawPhone.Trim();
        if (!PhoneRegex().IsMatch(cleaned))
        {
            throw new DomainException("Số điện thoại không hợp lệ (9–15 chữ số).");
        }

        return cleaned;
    }

    private static string? NormalizeOptionalGender(string? rawGender)
    {
        if (string.IsNullOrWhiteSpace(rawGender))
        {
            return null;
        }

        var trimmed = rawGender.Trim();
        if (trimmed.Length > 20)
        {
            throw new DomainException("Giới tính không được vượt quá 20 ký tự.");
        }

        return trimmed;
    }

    private static DateTime? NormalizeAndValidateDateOfBirth(DateTime? dob)
    {
        if (!dob.HasValue)
        {
            return null;
        }

        var dateOnly = DateTime.SpecifyKind(dob.Value.Date, DateTimeKind.Utc);
        if (dateOnly > DateTime.UtcNow.Date)
        {
            throw new DomainException("Ngày sinh không được lớn hơn ngày hiện tại.");
        }

        return dateOnly;
    }

    [GeneratedRegex(@"^\+?[0-9]{9,15}$")]
    private static partial Regex PhoneRegex();
}
