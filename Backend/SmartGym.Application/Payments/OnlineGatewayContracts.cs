namespace SmartGym.Application.Payments;

public sealed record OnlinePaymentUrl(string Url, DateTime ExpiresAtUtc);

public sealed record GatewayCallbackResult(
    bool IsValid,
    Guid? InvoiceId,
    decimal Amount,
    string? TransactionReference,
    string? Error,
    DateTime? PaidAtUtc = null,
    string? ResponseCode = null);

public interface IOnlinePaymentGateway
{
    Task<OnlinePaymentUrl> CreatePaymentUrlAsync(InvoiceItem invoice, string clientIp, CancellationToken cancellationToken = default);
    GatewayCallbackResult ValidateCallback(IReadOnlyDictionary<string, string> query);
}
