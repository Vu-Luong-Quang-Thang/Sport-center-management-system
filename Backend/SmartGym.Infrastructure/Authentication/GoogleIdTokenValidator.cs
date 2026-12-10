using Google.Apis.Auth;
using Microsoft.Extensions.Options;
using SmartGym.Application.Auth;

namespace SmartGym.Infrastructure.Authentication;

public sealed class GoogleIdTokenValidator(IOptions<GoogleAuthOptions> options) : IGoogleIdTokenValidator
{
    private readonly GoogleAuthOptions _options = options.Value;

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_options.ClientId?.Trim());

    public async Task<GoogleIdentity?> ValidateAsync(
        string credential,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (!IsConfigured || string.IsNullOrWhiteSpace(credential))
            return null;

        try
        {
            var payload = await GoogleJsonWebSignature.ValidateAsync(
                credential,
                new GoogleJsonWebSignature.ValidationSettings
                {
                    Audience = [_options.ClientId.Trim()]
                });

            if (string.IsNullOrWhiteSpace(payload.Subject)
                || string.IsNullOrWhiteSpace(payload.Email)
                || !payload.EmailVerified)
            {
                return null;
            }

            return new GoogleIdentity(payload.Subject, payload.Email, payload.EmailVerified, payload.Name);
        }
        catch (InvalidJwtException)
        {
            return null;
        }
        catch (ArgumentException)
        {
            return null;
        }
    }
}
