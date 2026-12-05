using System.Net;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Abstractions.Email;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Common;

namespace SmartGym.Application.Auth;

public sealed class AccountRecoveryService(
    IAuthUserRepository authUserRepository,
    IPasswordHasher passwordHasher,
    IOneTimeTokenStore oneTimeTokenStore,
    IEmailService emailService) : IAccountRecoveryService
{
    public static readonly TimeSpan PasswordResetTokenLifetime = TimeSpan.FromMinutes(15);
    public static readonly TimeSpan EmailVerificationTokenLifetime = TimeSpan.FromHours(24);

    public async Task<AccountActionResponse> ChangePasswordAsync(
        Guid userId,
        ChangePasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (userId == Guid.Empty)
        {
            throw new UnauthorizedAppException("Phiên đăng nhập không hợp lệ.");
        }

        if (string.IsNullOrWhiteSpace(request.CurrentPassword))
        {
            throw new DomainException("Vui lòng nhập mật khẩu hiện tại.");
        }

        CredentialValidator.ValidatePasswordStrength(request.NewPassword);

        if (string.Equals(request.CurrentPassword, request.NewPassword, StringComparison.Ordinal))
        {
            throw new DomainException("Mật khẩu mới phải khác mật khẩu hiện tại.");
        }

        var user = await authUserRepository.GetTrackedByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy thông tin người dùng.");

        if (!user.Status)
        {
            throw new ForbiddenException("Tài khoản đã bị vô hiệu hóa.");
        }

        if (!passwordHasher.Verify(request.CurrentPassword, user.PasswordHash))
        {
            throw new UnauthorizedAppException("Mật khẩu hiện tại không chính xác.");
        }

        user.PasswordHash = passwordHasher.Hash(request.NewPassword);
        await authUserRepository.SaveChangesAsync(cancellationToken);

        return new AccountActionResponse("Đổi mật khẩu thành công.");
    }

    public async Task<AccountActionResponse> RequestPasswordResetAsync(
        ForgotPasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var normalizedEmail = CredentialValidator.NormalizeAndValidateEmail(request.Email);
        var user = await authUserRepository.GetTrackedByEmailAsync(normalizedEmail, cancellationToken);

        if (user is not null && user.Status)
        {
            var issued = await oneTimeTokenStore.IssueTokenAsync(
                OneTimeTokenPurpose.PasswordReset,
                normalizedEmail,
                PasswordResetTokenLifetime,
                cancellationToken);

            var safeName = WebUtility.HtmlEncode(user.FullName);
            var body = $"""
                <p>Xin chào <strong>{safeName}</strong>,</p>
                <p>Mã OTP khôi phục mật khẩu của bạn là: <strong>{issued.RawToken}</strong></p>
                <p>Mã có hiệu lực trong vòng 15 phút và chỉ sử dụng một lần.</p>
                """;

            await emailService.SendAsync(
                normalizedEmail,
                "[Sport Center] Mã OTP khôi phục mật khẩu",
                body,
                cancellationToken);
        }

        return new AccountActionResponse(
            "Nếu email đã đăng ký và đang hoạt động, mã OTP khôi phục mật khẩu (hiệu lực 15 phút) đã được gửi.");
    }

    public async Task<AccountActionResponse> VerifyPasswordResetTokenAsync(
        VerifyOtpTokenRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var normalizedEmail = CredentialValidator.NormalizeAndValidateEmail(request.Email);
        var rawToken = RequireOtpToken(request.Token);

        var isValid = await oneTimeTokenStore.ValidateTokenAsync(
            OneTimeTokenPurpose.PasswordReset,
            normalizedEmail,
            rawToken,
            cancellationToken);

        if (!isValid)
        {
            throw new DomainException("Mã OTP không chính xác hoặc đã hết hạn.");
        }

        return new AccountActionResponse("Mã OTP hợp lệ.");
    }

    public async Task<AccountActionResponse> ResetPasswordAsync(
        ResetPasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var normalizedEmail = CredentialValidator.NormalizeAndValidateEmail(request.Email);
        var rawToken = RequireOtpToken(request.Token);
        CredentialValidator.ValidatePasswordStrength(request.NewPassword);

        var consumed = await oneTimeTokenStore.TryConsumeTokenAsync(
            OneTimeTokenPurpose.PasswordReset,
            normalizedEmail,
            rawToken,
            cancellationToken);

        if (!consumed)
        {
            throw new DomainException("Mã OTP không chính xác, đã hết hạn hoặc đã được sử dụng.");
        }

        var user = await authUserRepository.GetTrackedByEmailAsync(normalizedEmail, cancellationToken);
        if (user is null || !user.Status)
        {
            throw new DomainException("Không thể đặt lại mật khẩu cho tài khoản này.");
        }

        user.PasswordHash = passwordHasher.Hash(request.NewPassword);
        await authUserRepository.SaveChangesAsync(cancellationToken);

        return new AccountActionResponse(
            "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.");
    }

    public async Task<AccountActionResponse> RequestEmailVerificationAsync(
        RequestEmailVerificationRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var normalizedEmail = CredentialValidator.NormalizeAndValidateEmail(request.Email);
        var user = await authUserRepository.GetTrackedByEmailAsync(normalizedEmail, cancellationToken);

        if (user is not null && user.Status)
        {
            var issued = await oneTimeTokenStore.IssueTokenAsync(
                OneTimeTokenPurpose.EmailVerification,
                normalizedEmail,
                EmailVerificationTokenLifetime,
                cancellationToken);

            var safeName = WebUtility.HtmlEncode(user.FullName);
            var body = $"""
                <p>Xin chào <strong>{safeName}</strong>,</p>
                <p>Mã OTP xác thực địa chỉ email của bạn là: <strong>{issued.RawToken}</strong></p>
                <p>Mã có hiệu lực trong vòng 24 giờ và chỉ sử dụng một lần.</p>
                """;

            await emailService.SendAsync(
                normalizedEmail,
                "[Sport Center] Mã xác thực địa chỉ email",
                body,
                cancellationToken);
        }

        return new AccountActionResponse(
            "Nếu email hợp lệ, mã xác thực (hiệu lực 24 giờ) đã được gửi.");
    }

    public async Task<AccountActionResponse> VerifyEmailAsync(
        VerifyEmailRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var normalizedEmail = CredentialValidator.NormalizeAndValidateEmail(request.Email);
        var rawToken = RequireOtpToken(request.Token);

        var consumed = await oneTimeTokenStore.TryConsumeTokenAsync(
            OneTimeTokenPurpose.EmailVerification,
            normalizedEmail,
            rawToken,
            cancellationToken);

        if (!consumed)
        {
            throw new DomainException("Mã xác thực không chính xác, đã hết hạn hoặc đã được sử dụng.");
        }

        var user = await authUserRepository.GetTrackedByEmailAsync(normalizedEmail, cancellationToken);
        if (user is null || !user.Status)
        {
            throw new DomainException("Tài khoản không hợp lệ hoặc đã bị vô hiệu hóa.");
        }

        return new AccountActionResponse("Xác thực địa chỉ email thành công.");
    }

    private static string RequireOtpToken(string? rawToken)
    {
        var trimmed = rawToken?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            throw new DomainException("Vui lòng nhập mã OTP xác thực.");
        }

        return trimmed;
    }
}
