using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using SmartGym.Application.Common;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Payments;
using SmartGym.Domain.Constants;

namespace SmartGym.Infrastructure.Payments;

public sealed class VnPayGateway(IOptions<VnPayOptions> configured) : IOnlinePaymentGateway
{
    private readonly VnPayOptions options = configured.Value;

    public Task<OnlinePaymentUrl> CreatePaymentUrlAsync(InvoiceItem invoice, string clientIp, CancellationToken cancellationToken = default)
    {
        EnsureConfigured();

        if (!string.Equals(invoice.Status, InvoiceStatuses.Pending, StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Chỉ hóa đơn đang chờ thanh toán mới có thể tạo liên kết VNPay.");

        if (invoice.TotalAmount <= 0)
            throw new ValidationException("Số tiền thanh toán VNPay phải lớn hơn 0.");

        var nowUtc = DateTime.UtcNow;
        var expiresUtc = nowUtc.AddMinutes(15);

        // VNPay 2.1.0 requires vnp_CreateDate and vnp_ExpireDate in Vietnam time (GMT+7).
        var nowVn = CenterTime.ToLocal(nowUtc);
        var expiresVn = CenterTime.ToLocal(expiresUtc);

        var fields = new SortedDictionary<string, string>(StringComparer.Ordinal)
        {
            ["vnp_Version"] = "2.1.0",
            ["vnp_Command"] = "pay",
            ["vnp_TmnCode"] = options.TmnCode.Trim(),
            ["vnp_Amount"] = decimal.Round(invoice.TotalAmount * 100m, 0).ToString("0", CultureInfo.InvariantCulture),
            ["vnp_CreateDate"] = nowVn.ToString("yyyyMMddHHmmss", CultureInfo.InvariantCulture),
            ["vnp_ExpireDate"] = expiresVn.ToString("yyyyMMddHHmmss", CultureInfo.InvariantCulture),
            ["vnp_CurrCode"] = "VND",
            ["vnp_IpAddr"] = NormalizeClientIp(clientIp),
            ["vnp_Locale"] = "vn",
            ["vnp_OrderInfo"] = $"Thanh toan {invoice.InvoiceNumber}",
            ["vnp_OrderType"] = "other",
            ["vnp_ReturnUrl"] = options.ReturnUrl.Trim(),
            ["vnp_TxnRef"] = invoice.Id.ToString("N")
        };

        var canonical = Canonical(fields);
        var signature = Sign(canonical);
        var url = $"{options.BaseUrl.Trim()}?{canonical}&vnp_SecureHash={signature}";
        return Task.FromResult(new OnlinePaymentUrl(url, expiresUtc));
    }

    public GatewayCallbackResult ValidateCallback(IReadOnlyDictionary<string, string> query)
    {
        EnsureConfigured();

        if (!query.TryGetValue("vnp_SecureHash", out var supplied) || string.IsNullOrWhiteSpace(supplied))
            return Invalid("Missing signature.");

        var fields = new SortedDictionary<string, string>(
            query
                .Where(x => x.Key.StartsWith("vnp_", StringComparison.Ordinal)
                    && x.Key is not "vnp_SecureHash" and not "vnp_SecureHashType"
                    && !string.IsNullOrEmpty(x.Value))
                .ToDictionary(x => x.Key, x => x.Value),
            StringComparer.Ordinal);

        var expected = Sign(Canonical(fields));
        byte[] suppliedBytes;
        try
        {
            suppliedBytes = Convert.FromHexString(supplied.Trim());
        }
        catch (FormatException)
        {
            return Invalid("Invalid signature format.");
        }

        if (!CryptographicOperations.FixedTimeEquals(Convert.FromHexString(expected), suppliedBytes))
            return Invalid("Invalid signature.");

        var tmnCode = query.GetValueOrDefault("vnp_TmnCode");
        if (!string.IsNullOrWhiteSpace(tmnCode) && !string.Equals(tmnCode, options.TmnCode.Trim(), StringComparison.Ordinal))
            return Invalid("Invalid merchant terminal code.");

        var responseCode = query.GetValueOrDefault("vnp_ResponseCode");
        var transactionStatus = query.GetValueOrDefault("vnp_TransactionStatus");
        if (responseCode != "00" || transactionStatus != "00")
            return Invalid("Payment was not successful.", responseCode);

        if (!Guid.TryParseExact(query.GetValueOrDefault("vnp_TxnRef"), "N", out var invoiceId))
            return Invalid("Invalid invoice reference.", responseCode);

        if (!long.TryParse(query.GetValueOrDefault("vnp_Amount"), NumberStyles.Integer, CultureInfo.InvariantCulture, out var minorAmount)
            || minorAmount <= 0)
            return Invalid("Invalid amount.", responseCode);

        var reference = query.GetValueOrDefault("vnp_TransactionNo");
        if (string.IsNullOrWhiteSpace(reference))
            return Invalid("Missing transaction reference.", responseCode);

        var paidAtUtc = ParseVnPayDateToUtc(query.GetValueOrDefault("vnp_PayDate")) ?? DateTime.UtcNow;
        return new(true, invoiceId, minorAmount / 100m, reference.Trim(), null, paidAtUtc, responseCode);
    }

    private string Sign(string value)
    {
        using var hmac = new HMACSHA512(Encoding.UTF8.GetBytes(options.HashSecret.Trim()));
        return Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(value))).ToLowerInvariant();
    }

    // Official VNPay 2.1.0 C# convention uses WebUtility.UrlEncode (spaces -> '+').
    private static string Canonical(IEnumerable<KeyValuePair<string, string>> fields) =>
        string.Join("&", fields
            .Where(x => !string.IsNullOrEmpty(x.Value))
            .Select(x => $"{WebUtility.UrlEncode(x.Key)}={WebUtility.UrlEncode(x.Value)}"));

    private static string NormalizeClientIp(string? rawIp)
    {
        if (string.IsNullOrWhiteSpace(rawIp) || !IPAddress.TryParse(rawIp.Trim(), out var ip))
            return "127.0.0.1";

        if (IPAddress.IsLoopback(ip))
            return "127.0.0.1";

        if (ip.IsIPv4MappedToIPv6)
            return ip.MapToIPv4().ToString();

        return ip.AddressFamily == AddressFamily.InterNetwork ? ip.ToString() : "127.0.0.1";
    }

    private static DateTime? ParseVnPayDateToUtc(string? rawPayDate)
    {
        if (string.IsNullOrWhiteSpace(rawPayDate))
            return null;

        if (!DateTime.TryParseExact(rawPayDate.Trim(), "yyyyMMddHHmmss", CultureInfo.InvariantCulture, DateTimeStyles.None, out var vnLocal))
            return null;

        return DateTime.SpecifyKind(vnLocal.AddHours(-7), DateTimeKind.Utc);
    }

    private static GatewayCallbackResult Invalid(string error, string? responseCode = null) =>
        new(false, null, 0m, null, error, null, responseCode);

    private void EnsureConfigured()
    {
        if (string.IsNullOrWhiteSpace(options.TmnCode)
            || string.IsNullOrWhiteSpace(options.HashSecret)
            || string.IsNullOrWhiteSpace(options.ReturnUrl))
        {
            throw new ConflictException("Cổng thanh toán VNPay chưa được cấu hình đầy đủ (VnPay:TmnCode, HashSecret, ReturnUrl).");
        }
    }
}
