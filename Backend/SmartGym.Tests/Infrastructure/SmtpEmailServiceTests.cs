using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using SmartGym.Infrastructure.Email;

namespace SmartGym.Tests.Infrastructure;

public sealed class SmtpEmailServiceTests
{
    [Fact]
    public async Task SendAsync_UsesDevelopmentFallbackWhenSmtpIsNotConfigured()
    {
        var service = new SmtpEmailService(
            Options.Create(new SmtpOptions()),
            NullLogger<LoggingEmailService>.Instance);

        await service.SendAsync("member@example.com", "Subject", "Body");
    }

    [Fact]
    public async Task SendAsync_RejectsPartialSmtpConfigurationInsteadOfPretendingToSend()
    {
        var service = new SmtpEmailService(
            Options.Create(new SmtpOptions { From = "noreply@example.com" }),
            NullLogger<LoggingEmailService>.Instance);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.SendAsync("member@example.com", "Subject", "Body"));
    }
}
