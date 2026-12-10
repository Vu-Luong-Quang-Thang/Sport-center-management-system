namespace SmartGym.Application.Common.Exceptions;

public sealed class GoogleSignInNotConfiguredException()
    : Exception("Đăng nhập Google chưa được cấu hình cho môi trường này.");
