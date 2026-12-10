using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Auth;
using SmartGym.Application.Common.Exceptions;

namespace SmartGym.Api.Endpoints.Auth;

/// <summary>
/// Authentication &amp; Identity endpoints (<c>/api/auth</c>).
/// Declared <c>partial</c> so Account Recovery &amp; Email Verification routes (PR 3) stay modular.
/// </summary>
public static partial class AuthEndpoints
{
    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/auth").WithTags("Auth");

        group.MapPost("/register", async (
                RegisterRequest request,
                IAuthService authService,
                CancellationToken cancellationToken) =>
            {
                var response = await authService.RegisterAsync(request, cancellationToken);
                return Results.Created("/api/auth/me", response);
            })
            .AllowAnonymous()
            .WithName("Register")
            .WithSummary("Đăng ký tài khoản hội viên mới (hoặc nhân sự khi được gọi bởi center_manager)")
            .Produces<AuthResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/login", async (
                LoginRequest request,
                IAuthService authService,
                CancellationToken cancellationToken) =>
            {
                var response = await authService.LoginAsync(request, cancellationToken);
                return Results.Ok(response);
            })
            .AllowAnonymous()
            .WithName("Login")
            .WithSummary("Đăng nhập bằng email và mật khẩu để nhận JWT Bearer token")
            .Produces<AuthResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/google", async (
                GoogleLoginRequest request,
                IAuthService authService,
                CancellationToken cancellationToken) =>
            {
                var response = await authService.LoginWithGoogleAsync(request, cancellationToken);
                return Results.Ok(response);
            })
            .AllowAnonymous()
            .WithName("GoogleLogin")
            .WithSummary("Đăng nhập bằng Google ID token đã xác minh để nhận JWT của hệ thống")
            .Produces<AuthResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        group.MapPost("/google/register", async (
                GoogleRegisterRequest request,
                IAuthService authService,
                CancellationToken cancellationToken) =>
            {
                var response = await authService.RegisterWithGoogleAsync(request, cancellationToken);
                return Results.Created("/api/auth/me", response);
            })
            .AllowAnonymous()
            .WithName("GoogleRegisterMember")
            .WithSummary("Đăng ký tài khoản hội viên mới bằng Google ID token đã xác minh")
            .Produces<AuthResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        group.MapGet("/me", async (
                ICurrentUserService currentUserService,
                IAuthService authService,
                CancellationToken cancellationToken) =>
            {
                if (!currentUserService.UserId.HasValue)
                {
                    throw new UnauthorizedAppException("Phiên đăng nhập không hợp lệ.");
                }

                var summary = await authService.GetCurrentUserAsync(
                    currentUserService.UserId.Value,
                    cancellationToken);
                return Results.Ok(summary);
            })
            .RequireAuthorization()
            .WithName("GetCurrentUser")
            .WithSummary("Lấy thông tin tài khoản hiện tại từ JWT Bearer token")
            .Produces<AuthUserSummary>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapAccountRecoveryEndpoints();

        return app;
    }
}
