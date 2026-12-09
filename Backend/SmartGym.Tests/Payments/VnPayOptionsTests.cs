using System.Net;
using Microsoft.Extensions.Options;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Payments;
using SmartGym.Domain.Constants;
using SmartGym.Infrastructure.Payments;

namespace SmartGym.Tests.Payments;

public sealed class VnPayOptionsTests
{
    [Fact]
    public void Defaults_use_sandbox_and_no_embedded_secret()
    {
        var options = new VnPayOptions();
        Assert.Contains("sandbox.vnpayment.vn", options.BaseUrl, StringComparison.OrdinalIgnoreCase);
        Assert.True(string.IsNullOrEmpty(options.HashSecret));
        Assert.True(string.IsNullOrEmpty(options.TmnCode));
    }

    [Fact]
    public async Task CreatePaymentUrl_and_ValidateCallback_round_trip_succeeds_with_hmac_sha512()
    {
        var options = new VnPayOptions
        {
            TmnCode = "DEMO1234",
            HashSecret = "TEST_SECRET_KEY_1234567890",
            ReturnUrl = "https://localhost:5001/api/payments/online/vnpay/callback"
        };
        var gateway = new VnPayGateway(Options.Create(options));
        var invoiceId = Guid.NewGuid();
        var invoice = new InvoiceItem(
            invoiceId, "INV-20261208-ABCD1234", Guid.NewGuid(), Guid.NewGuid(),
            890_000m, InvoiceStatuses.Pending, null, DateTime.UtcNow, null, null, null, null);

        var paymentUrl = await gateway.CreatePaymentUrlAsync(invoice, "::1");
        Assert.Contains("vnp_IpAddr=127.0.0.1", paymentUrl.Url, StringComparison.Ordinal);
        Assert.Contains("vnp_Amount=89000000", paymentUrl.Url, StringComparison.Ordinal);
        Assert.Contains("vnp_OrderInfo=Thanh+toan+", paymentUrl.Url, StringComparison.Ordinal);

        // Simulate VNPay callback by parsing generated query and signing a success response
        var uri = new Uri(paymentUrl.Url);
        var queryParts = uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries)
            .Select(p => p.Split('=', 2))
            .ToDictionary(p => WebUtility.UrlDecode(p[0]), p => WebUtility.UrlDecode(p[1]), StringComparer.Ordinal);

        var callbackParams = new SortedDictionary<string, string>(StringComparer.Ordinal)
        {
            ["vnp_TmnCode"] = options.TmnCode,
            ["vnp_Amount"] = queryParts["vnp_Amount"],
            ["vnp_TxnRef"] = queryParts["vnp_TxnRef"],
            ["vnp_ResponseCode"] = "00",
            ["vnp_TransactionStatus"] = "00",
            ["vnp_TransactionNo"] = "14567890",
            ["vnp_PayDate"] = queryParts["vnp_CreateDate"]
        };

        var canonical = string.Join("&", callbackParams.Select(x => $"{WebUtility.UrlEncode(x.Key)}={WebUtility.UrlEncode(x.Value)}"));
        using var hmac = new System.Security.Cryptography.HMACSHA512(System.Text.Encoding.UTF8.GetBytes(options.HashSecret));
        callbackParams["vnp_SecureHash"] = Convert.ToHexString(hmac.ComputeHash(System.Text.Encoding.UTF8.GetBytes(canonical))).ToLowerInvariant();

        var validated = gateway.ValidateCallback(callbackParams);
        Assert.True(validated.IsValid);
        Assert.Equal(invoiceId, validated.InvoiceId);
        Assert.Equal(890_000m, validated.Amount);
        Assert.Equal("14567890", validated.TransactionReference);

        // Tampering with amount must fail signature check
        callbackParams["vnp_Amount"] = "10000";
        var tampered = gateway.ValidateCallback(callbackParams);
        Assert.False(tampered.IsValid);
    }

    [Fact]
    public async Task CreatePaymentUrl_rejects_non_pending_invoice()
    {
        var gateway = new VnPayGateway(Options.Create(new VnPayOptions
        {
            TmnCode = "DEMO1234",
            HashSecret = "TEST_SECRET_KEY_1234567890",
            ReturnUrl = "https://localhost:5001/api/payments/online/vnpay/callback"
        }));

        var completedInvoice = new InvoiceItem(
            Guid.NewGuid(), "INV-20261208-DONE1234", Guid.NewGuid(), Guid.NewGuid(),
            500_000m, InvoiceStatuses.Completed, PaymentMethods.Cash, DateTime.UtcNow, DateTime.UtcNow, Guid.NewGuid(), null, null);

        await Assert.ThrowsAsync<ConflictException>(() => gateway.CreatePaymentUrlAsync(completedInvoice, "127.0.0.1"));
    }
}
