using System.Text;

namespace SmartGym.Infrastructure.Authentication;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";
    public const int MinimumSecretByteLength = 32;

    public string Issuer { get; init; } = "SmartGym.Api";
    public string Audience { get; init; } = "SmartGym.Client";
    public string Secret { get; init; } = string.Empty;
    public int ExpiresInMinutes { get; init; } = 60;

    public void EnsureValid()
    {
        if (string.IsNullOrWhiteSpace(Issuer))
        {
            throw new InvalidOperationException("Jwt:Issuer is required.");
        }

        if (string.IsNullOrWhiteSpace(Audience))
        {
            throw new InvalidOperationException("Jwt:Audience is required.");
        }

        if (string.IsNullOrWhiteSpace(Secret) ||
            Encoding.UTF8.GetByteCount(Secret) < MinimumSecretByteLength)
        {
            throw new InvalidOperationException(
                $"Jwt:Secret is required and must be at least {MinimumSecretByteLength} bytes (characters) for HS256 security. " +
                "Configure it in appsettings.Development.json or via dotnet user-secrets.");
        }

        if (ExpiresInMinutes <= 0)
        {
            throw new InvalidOperationException("Jwt:ExpiresInMinutes must be greater than zero.");
        }
    }
}
