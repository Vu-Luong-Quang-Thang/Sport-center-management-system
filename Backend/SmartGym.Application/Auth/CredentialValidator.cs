using System.Net.Mail;
using SmartGym.Domain.Common;

namespace SmartGym.Application.Auth;

internal static class CredentialValidator
{
    public static string NormalizeAndValidateEmail(string? rawEmail)
    {
        var email = rawEmail?.Trim().ToLowerInvariant() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(email) || email.Length > 100)
        {
            throw new DomainException("Email không hợp lệ.");
        }

        if (!MailAddress.TryCreate(email, out var parsed) ||
            !string.Equals(parsed.Address, email, StringComparison.OrdinalIgnoreCase) ||
            !parsed.Host.Contains('.', StringComparison.Ordinal))
        {
            throw new DomainException("Định dạng email không hợp lệ.");
        }

        return email;
    }

    public static void ValidatePasswordStrength(string? password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length is < 6 or > 128)
        {
            throw new DomainException("Mật khẩu phải từ 6 đến 128 ký tự.");
        }
    }
}
