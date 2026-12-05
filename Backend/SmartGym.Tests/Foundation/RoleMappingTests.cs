using SmartGym.Domain.Constants;
using SmartGym.Domain.Enums;

namespace SmartGym.Tests.Foundation;

public sealed class RoleMappingTests
{
    [Theory]
    [InlineData("center_manager", UserRole.CenterManager)]
    [InlineData("CenterManager", UserRole.CenterManager)]
    [InlineData("manager", UserRole.CenterManager)]
    [InlineData("receptionist", UserRole.Receptionist)]
    [InlineData("coach", UserRole.Coach)]
    [InlineData("member", UserRole.Member)]
    public void TryParseUserRole_ValidAliases_ReturnsExpectedRole(string input, UserRole expected)
    {
        var parsed = RoleNames.TryParseUserRole(input, out var actual);

        Assert.True(parsed);
        Assert.Equal(expected, actual);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("super_hacker")]
    public void TryParseUserRole_InvalidRole_ReturnsFalse(string? input)
    {
        var parsed = RoleNames.TryParseUserRole(input, out _);

        Assert.False(parsed);
    }

    [Fact]
    public void AllCanonicalRoleNames_ContainsExactlyFourProjectRoles()
    {
        Assert.Equal(4, RoleNames.All.Length);
        Assert.Contains("center_manager", RoleNames.All);
        Assert.Contains("receptionist", RoleNames.All);
        Assert.Contains("coach", RoleNames.All);
        Assert.Contains("member", RoleNames.All);
    }
}
