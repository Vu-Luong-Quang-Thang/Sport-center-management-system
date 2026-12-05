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
    bool Verify(string password, string storedHash);
}

public interface ITokenService
{
    string GenerateJwtToken(User user, string roleName);
    ClaimsPrincipal? ValidateToken(string token);
}
