using System.Security.Claims;
using Microsoft.Extensions.Options;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Authentication;

namespace SmartGym.Tests.Auth;

public sealed class TokenAndPasswordTests
{
    private const string ValidTestJwtKey = "UnitTestOnly_JwtSigningKey_AtLeast32BytesLong!";

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("too-short-key-under-32-bytes")]
    public void JwtOptions_EnsureValid_RejectsWeakOrEmptySecret(string weakSecret)
    {
        var options = new JwtOptions
        {
            Issuer = "SmartGym.Api",
            Audience = "SmartGym.Client",
            Secret = weakSecret,
            ExpiresInMinutes = 60
        };

        Assert.Throws<InvalidOperationException>(() => options.EnsureValid());
    }

    [Fact]
    public void PasswordHasher_HashesWithBCrypt_AndNeverAcceptsPlaintextOrWrongPassword()
    {
        var hasher = new PasswordHasher();
        var hash = hasher.Hash("Password@123");

        Assert.StartsWith("$2", hash, StringComparison.Ordinal);
        Assert.True(hasher.Verify("Password@123", hash));
        Assert.False(hasher.Verify("123456", hash));
        Assert.False(hasher.Verify("password", hash));
        Assert.False(hasher.Verify("Password@123", "not-a-valid-bcrypt-hash"));
        Assert.False(hasher.Verify("Password@123", null));
    }

    [Fact]
    public void TokenService_GeneratesAndValidatesToken_WithCanonicalRoleAndExtraClaims()
    {
        var jwtOptions = Options.Create(new JwtOptions
        {
            Issuer = "SmartGym.Api",
            Audience = "SmartGym.Client",
            Secret = ValidTestJwtKey,
            ExpiresInMinutes = 60
        });

        var tokenService = new TokenService(jwtOptions);
        var coachId = Guid.NewGuid();
        var user = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Coach Minh",
            Email = "coach.minh@sportcenter.vn",
            Status = true
        };

        var generated = tokenService.CreateToken(
            user,
            "Coach",
            new Dictionary<string, string> { ["coach_id"] = coachId.ToString() });

        var principal = tokenService.ValidateToken(generated.AccessToken);

        Assert.NotNull(principal);
        Assert.Equal(user.Id.ToString(), principal.FindFirstValue(ClaimTypes.NameIdentifier));
        Assert.Equal(RoleNames.Coach, principal.FindFirstValue(ClaimTypes.Role));
        Assert.True(principal.IsInRole(RoleNames.Coach));
        Assert.Equal(coachId.ToString(), principal.FindFirstValue("coach_id"));
    }

    [Fact]
    public void TokenService_ValidateToken_RejectsTamperedSignature()
    {
        var tokenService = new TokenService(Options.Create(new JwtOptions
        {
            Issuer = "SmartGym.Api",
            Audience = "SmartGym.Client",
            Secret = ValidTestJwtKey,
            ExpiresInMinutes = 60
        }));

        var user = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Member An",
            Email = "member.an@sportcenter.vn",
            MemberCode = "MB-00000001"
        };

        var token = tokenService.GenerateJwtToken(user, RoleNames.Member);
        var parts = token.Split('.');
        var tampered = $"{parts[0]}.{parts[1]}.tamperedSignatureValue";

        Assert.Null(tokenService.ValidateToken(tampered));
    }
}
