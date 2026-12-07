using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SmartGym.Application.Abstractions.Email;

namespace SmartGym.Infrastructure.Email;

public sealed class SmtpEmailService(
    IOptions<SmtpOptions> smtpOptions,
    ILogger<LoggingEmailService> fallbackLogger) : IEmailService
{
    public async Task SendAsync(
        string toEmail,
        string subject,
        string htmlBody,
        CancellationToken cancellationToken = default)
    {
        var settings = smtpOptions.Value;
        var hasAnySmtpSetting = !string.IsNullOrWhiteSpace(settings.From)
            || !string.IsNullOrWhiteSpace(settings.User)
            || !string.IsNullOrWhiteSpace(settings.Password);
        if (string.IsNullOrWhiteSpace(settings.Host))
        {
            if (hasAnySmtpSetting)
                throw new InvalidOperationException("Cấu hình SMTP chưa đầy đủ: cần Smtp:Host khi đã khai báo thông tin SMTP khác.");
            await new LoggingEmailService(fallbackLogger)
                .SendAsync(toEmail, subject, htmlBody, cancellationToken);
            return;
        }

        if (settings.Port is < 1 or > 65535 || string.IsNullOrWhiteSpace(settings.From))
            throw new InvalidOperationException("SMTP yêu cầu Smtp:Host, Smtp:Port hợp lệ và Smtp:From.");
        if (!string.IsNullOrWhiteSpace(settings.User) && string.IsNullOrWhiteSpace(settings.Password))
            throw new InvalidOperationException("Đã cấu hình Smtp:User nhưng thiếu Smtp:Password trong User Secrets.");

        using var message = new MailMessage
        {
            From = new MailAddress(settings.From, settings.FromName),
            Subject = subject,
            Body = htmlBody,
            IsBodyHtml = true
        };
        message.To.Add(new MailAddress(toEmail));

        using var client = new SmtpClient(settings.Host, settings.Port)
        {
            EnableSsl = settings.EnableSsl,
            DeliveryMethod = SmtpDeliveryMethod.Network,
            UseDefaultCredentials = false
        };
        if (!string.IsNullOrWhiteSpace(settings.User))
            client.Credentials = new NetworkCredential(settings.User, settings.Password);

        await client.SendMailAsync(message, cancellationToken);
    }
}
