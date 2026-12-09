namespace SmartGym.Infrastructure.Payments;

public sealed class VnPayOptions
{
    public const string SectionName = "VnPay";
    public string TmnCode { get; init; } = string.Empty;
    public string HashSecret { get; init; } = string.Empty;
    public string BaseUrl { get; init; } = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
    public string ReturnUrl { get; init; } = string.Empty;

    /// <summary>
    /// Optional Frontend URL to redirect the member's browser after /callback validates VNPay return parameters
    /// (e.g. http://localhost:5173/payments/vnpay-return). When empty, /callback returns JSON directly.
    /// </summary>
    public string FrontendReturnUrl { get; init; } = string.Empty;
}
