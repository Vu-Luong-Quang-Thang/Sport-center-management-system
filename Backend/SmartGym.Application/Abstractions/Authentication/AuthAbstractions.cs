using System.Security.Claims;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Abstractions.Authentication;

public interface ICurrentUserService
{
    Guid? UserId { get; }
    string? Email { get; }
    string? Role { get; }
    bool IsAuthenticated { get; }
}

public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string password, string? storedHash);
}

public sealed record GeneratedJwtToken(
    string AccessToken,
    DateTime ExpiresAtUtc);

public interface ITokenService
{
    string GenerateJwtToken(User user, string roleName);
    GeneratedJwtToken CreateToken(
        User user,
        string roleName,
        IReadOnlyDictionary<string, string>? additionalClaims = null);
    ClaimsPrincipal? ValidateToken(string token);
}
