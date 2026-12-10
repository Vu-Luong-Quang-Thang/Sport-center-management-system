using Microsoft.Extensions.Options;
using SmartGym.Infrastructure.Authentication;

namespace SmartGym.Tests.Auth;

public sealed class GoogleIdTokenValidatorTests
{
    [Fact]
    public async Task ValidateAsync_ReturnsNullWhenCredentialIsMalformed()
    {
        var validator = new GoogleIdTokenValidator(Options.Create(new GoogleAuthOptions
        {
            ClientId = "  test-client.apps.googleusercontent.com  "
        }));

        var identity = await validator.ValidateAsync("not-a-google-id-token");

        Assert.True(validator.IsConfigured);
        Assert.Null(identity);
    }

    [Fact]
    public async Task ValidateAsync_IsDisabledWhenClientIdIsMissing()
    {
        var validator = new GoogleIdTokenValidator(Options.Create(new GoogleAuthOptions()));

        var identity = await validator.ValidateAsync("not-a-google-id-token");

        Assert.False(validator.IsConfigured);
        Assert.Null(identity);
    }

    [Fact]
    public async Task ValidateAsync_TreatsWhitespaceOnlyClientIdAsNotConfigured()
    {
        var validator = new GoogleIdTokenValidator(Options.Create(new GoogleAuthOptions
        {
            ClientId = "  \t  "
        }));

        var identity = await validator.ValidateAsync("not-a-google-id-token");

        Assert.False(validator.IsConfigured);
        Assert.Null(identity);
    }
}
