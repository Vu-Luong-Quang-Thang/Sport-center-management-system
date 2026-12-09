namespace SmartGym.Application.Auth;

/// <summary>Validates a Google-issued ID token without exposing the Google SDK to Application.</summary>
public interface IGoogleIdTokenValidator
{
    bool IsConfigured { get; }

    Task<GoogleIdentity?> ValidateAsync(string credential, CancellationToken cancellationToken = default);
}
