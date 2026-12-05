namespace SmartGym.Application.Abstractions.Authentication;

public enum OneTimeTokenPurpose
{
    PasswordReset = 1,
    EmailVerification = 2
}

public sealed record IssuedOneTimeToken(
    string RawToken,
    DateTime ExpiresAtUtc);

public interface IOneTimeTokenStore
{
    Task<IssuedOneTimeToken> IssueTokenAsync(
        OneTimeTokenPurpose purpose,
        string normalizedEmail,
        TimeSpan lifetime,
        CancellationToken cancellationToken = default);

    Task<bool> ValidateTokenAsync(
        OneTimeTokenPurpose purpose,
        string normalizedEmail,
        string rawToken,
        CancellationToken cancellationToken = default);

    Task<bool> TryConsumeTokenAsync(
        OneTimeTokenPurpose purpose,
        string normalizedEmail,
        string rawToken,
        CancellationToken cancellationToken = default);
}
