namespace SmartGym.Application.Auth;

public sealed record ChangePasswordRequest(
    string CurrentPassword,
    string NewPassword);

public sealed record ForgotPasswordRequest(
    string Email);

public sealed record VerifyOtpTokenRequest(
    string Email,
    string Token);

public sealed record ResetPasswordRequest(
    string Email,
    string Token,
    string NewPassword);

public sealed record RequestEmailVerificationRequest(
    string Email);

public sealed record VerifyEmailRequest(
    string Email,
    string Token);

public sealed record AccountActionResponse(
    string Message,
    DateTime? ExpiresAtUtc = null);

public interface IAccountRecoveryService
{
    Task<AccountActionResponse> ChangePasswordAsync(
        Guid userId,
        ChangePasswordRequest request,
        CancellationToken cancellationToken = default);

    Task<AccountActionResponse> RequestPasswordResetAsync(
        ForgotPasswordRequest request,
        CancellationToken cancellationToken = default);

    Task<AccountActionResponse> VerifyPasswordResetTokenAsync(
        VerifyOtpTokenRequest request,
        CancellationToken cancellationToken = default);

    Task<AccountActionResponse> ResetPasswordAsync(
        ResetPasswordRequest request,
        CancellationToken cancellationToken = default);

    Task<AccountActionResponse> RequestEmailVerificationAsync(
        RequestEmailVerificationRequest request,
        CancellationToken cancellationToken = default);

    Task<AccountActionResponse> VerifyEmailAsync(
        VerifyEmailRequest request,
        CancellationToken cancellationToken = default);
}
