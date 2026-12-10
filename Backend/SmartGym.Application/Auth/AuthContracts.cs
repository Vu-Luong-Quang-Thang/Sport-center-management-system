namespace SmartGym.Application.Auth;

public sealed record RegisterRequest(
    string FullName,
    string Email,
    string Password,
    string? PhoneNumber = null,
    string? Gender = null,
    DateTime? DateOfBirth = null,
    string? RoleName = null);

public sealed record LoginRequest(
    string Email,
    string Password);

public sealed record GoogleLoginRequest(string Credential);

public sealed record GoogleRegisterRequest(string Credential);

public sealed record GoogleIdentity(string Subject, string Email, bool EmailVerified, string? Name = null);

public sealed record AuthUserSummary(
    Guid Id,
    string FullName,
    string Email,
    string? PhoneNumber,
    string Role,
    string? MemberCode,
    string? AvatarUrl);

public sealed record AuthResponse(
    string AccessToken,
    DateTime ExpiresAtUtc,
    AuthUserSummary User)
{
    public string Token => AccessToken;
    public Guid Id => User.Id;
    public string FullName => User.FullName;
    public string Email => User.Email;
    public string? PhoneNumber => User.PhoneNumber;
    public string Role => User.Role;
    public string? MemberCode => User.MemberCode;
    public string? AvatarUrl => User.AvatarUrl;
}

public interface IAuthService
{
    Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default);
    Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default);
    Task<AuthResponse> LoginWithGoogleAsync(GoogleLoginRequest request, CancellationToken cancellationToken = default);
    Task<AuthResponse> RegisterWithGoogleAsync(GoogleRegisterRequest request, CancellationToken cancellationToken = default);
    Task<AuthUserSummary> GetCurrentUserAsync(Guid userId, CancellationToken cancellationToken = default);
}
