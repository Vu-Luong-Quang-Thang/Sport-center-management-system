using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Auth;
using SmartGym.Application.Common.Exceptions;

namespace SmartGym.Api.Endpoints.Auth;

public static partial class AuthEndpoints
{
    private static RouteGroupBuilder MapAccountRecoveryEndpoints(this RouteGroupBuilder group)
    {
        group.MapPost("/change-password", async (
                ChangePasswordRequest request,
                ICurrentUserService currentUserService,
                IAccountRecoveryService recoveryService,
                CancellationToken cancellationToken) =>
            {
                if (!currentUserService.UserId.HasValue)
                {
                    throw new UnauthorizedAppException("Phiên đăng nhập không hợp lệ.");
                }

                var response = await recoveryService.ChangePasswordAsync(
                    currentUserService.UserId.Value,
                    request,
                    cancellationToken);
                return Results.Ok(response);
            })
            .RequireAuthorization()
            .WithName("ChangePassword")
            .WithSummary("Đổi mật khẩu cho người dùng đang đăng nhập")
            .Produces<AccountActionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/forgot-password", async (
                ForgotPasswordRequest request,
                IAccountRecoveryService recoveryService,
                CancellationToken cancellationToken) =>
            {
                var response = await recoveryService.RequestPasswordResetAsync(request, cancellationToken);
                return Results.Ok(response);
            })
            .AllowAnonymous()
            .WithName("ForgotPassword")
            .WithSummary("Yêu cầu gửi mã OTP một lần để khôi phục mật khẩu (hiệu lực 15 phút)")
            .Produces<AccountActionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        group.MapPost("/verify-reset-token", async (
                VerifyOtpTokenRequest request,
                IAccountRecoveryService recoveryService,
                CancellationToken cancellationToken) =>
            {
                var response = await recoveryService.VerifyPasswordResetTokenAsync(request, cancellationToken);
                return Results.Ok(response);
            })
            .AllowAnonymous()
            .WithName("VerifyPasswordResetToken")
            .WithSummary("Kiểm tra tính hợp lệ của mã OTP khôi phục mật khẩu trước khi đặt mật khẩu mới")
            .Produces<AccountActionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        group.MapPost("/reset-password", async (
                ResetPasswordRequest request,
                IAccountRecoveryService recoveryService,
                CancellationToken cancellationToken) =>
            {
                var response = await recoveryService.ResetPasswordAsync(request, cancellationToken);
                return Results.Ok(response);
            })
            .AllowAnonymous()
            .WithName("ResetPassword")
            .WithSummary("Đặt lại mật khẩu mới bằng mã OTP hợp lệ (tiêu thụ mã OTP một lần)")
            .Produces<AccountActionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        group.MapPost("/request-email-verification", async (
                RequestEmailVerificationRequest request,
                IAccountRecoveryService recoveryService,
                CancellationToken cancellationToken) =>
            {
                var response = await recoveryService.RequestEmailVerificationAsync(request, cancellationToken);
                return Results.Ok(response);
            })
            .AllowAnonymous()
            .WithName("RequestEmailVerification")
            .WithSummary("Gửi mã OTP xác thực địa chỉ email (hiệu lực 24 giờ)")
            .Produces<AccountActionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        group.MapPost("/verify-email", async (
                VerifyEmailRequest request,
                IAccountRecoveryService recoveryService,
                CancellationToken cancellationToken) =>
            {
                var response = await recoveryService.VerifyEmailAsync(request, cancellationToken);
                return Results.Ok(response);
            })
            .AllowAnonymous()
            .WithName("VerifyEmail")
            .WithSummary("Xác nhận mã OTP xác thực địa chỉ email")
            .Produces<AccountActionResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        return group;
    }
}
