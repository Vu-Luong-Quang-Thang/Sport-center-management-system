namespace SmartGym.Infrastructure.Authentication;

public sealed class GoogleAuthOptions
{
    public const string SectionName = "Google";

    public string ClientId { get; init; } = string.Empty;
}
