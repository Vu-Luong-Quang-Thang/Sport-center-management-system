using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Infrastructure.Authentication;

public sealed class TokenService : ITokenService
{
    private readonly JwtOptions _options;
    private readonly SymmetricSecurityKey _signingKey;

    public TokenService(IOptions<JwtOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value;
        _options.EnsureValid();
        _signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.Secret));
    }

    public string GenerateJwtToken(User user, string roleName) =>
        CreateToken(user, roleName).AccessToken;

    public GeneratedJwtToken CreateToken(
        User user,
        string roleName,
        IReadOnlyDictionary<string, string>? additionalClaims = null)
    {
        ArgumentNullException.ThrowIfNull(user);

        var canonicalRole = RoleNames.TryParseUserRole(roleName, out var parsedRole)
            ? RoleNames.ToRoleName(parsedRole)
            : RoleNames.Member;

        var nowUtc = DateTime.UtcNow;
        var expiresAtUtc = nowUtc.AddMinutes(_options.ExpiresInMinutes);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email ?? string.Empty),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Role, canonicalRole),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        if (!string.IsNullOrWhiteSpace(user.MemberCode))
        {
            claims.Add(new Claim("member_code", user.MemberCode));
        }

        if (additionalClaims is not null)
        {
            foreach (var (claimType, claimValue) in additionalClaims)
            {
                if (!string.IsNullOrWhiteSpace(claimType) && !string.IsNullOrWhiteSpace(claimValue))
                {
                    claims.Add(new Claim(claimType, claimValue));
                }
            }
        }

        var credentials = new SigningCredentials(_signingKey, SecurityAlgorithms.HmacSha256);
        var jwt = new JwtSecurityToken(
            issuer: _options.Issuer,
            audience: _options.Audience,
            claims: claims,
            notBefore: nowUtc,
            expires: expiresAtUtc,
            signingCredentials: credentials);

        var encodedToken = new JwtSecurityTokenHandler().WriteToken(jwt);
        return new GeneratedJwtToken(encodedToken, expiresAtUtc);
    }

    public ClaimsPrincipal? ValidateToken(string token)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return null;
        }

        var handler = new JwtSecurityTokenHandler();
        var parameters = BuildValidationParameters(_options, _signingKey);

        try
        {
            return handler.ValidateToken(token, parameters, out var validatedToken)
                is var principal &&
                validatedToken is JwtSecurityToken jwtToken &&
                string.Equals(jwtToken.Header.Alg, SecurityAlgorithms.HmacSha256, StringComparison.Ordinal)
                    ? principal
                    : null;
        }
        catch (SecurityTokenException)
        {
            return null;
        }
        catch (ArgumentException)
        {
            return null;
        }
    }

    public static TokenValidationParameters BuildValidationParameters(
        JwtOptions options,
        SecurityKey signingKey) =>
        new()
        {
            ValidateIssuer = true,
            ValidIssuer = options.Issuer,
            ValidateAudience = true,
            ValidAudience = options.Audience,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1),
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = signingKey,
            NameClaimType = ClaimTypes.Name,
            RoleClaimType = ClaimTypes.Role
        };
}
