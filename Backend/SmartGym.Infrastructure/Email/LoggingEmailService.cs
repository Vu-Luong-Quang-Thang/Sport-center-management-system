using Microsoft.Extensions.Logging;
using SmartGym.Application.Abstractions.Email;

namespace SmartGym.Infrastructure.Email;

/// <summary>
/// Safe default email adapter for local/test development when external SMTP is not configured.
/// </summary>
public sealed class LoggingEmailService(ILogger<LoggingEmailService> logger) : IEmailService
{
    public Task SendAsync(string toEmail, string subject, string htmlBody, CancellationToken cancellationToken = default)
    {
        logger.LogInformation("Simulated email dispatch to {Recipient} with subject '{Subject}'.", toEmail, subject);
        return Task.CompletedTask;
    }
}
