using System.Text.Json;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Memberships;

internal sealed record SubscriptionQuote(
    string Period,
    int Quantity,
    int Months,
    decimal GrossAmount,
    decimal DiscountPct,
    decimal DiscountAmount,
    decimal NetAmount);

internal static class SubscriptionFactory
{
    public static SubscriptionQuote Quote(Package package, string? billingPeriod, int quantity = 1)
    {
        var period = billingPeriod?.Trim().ToLowerInvariant();
        var baseMonths = period switch
        {
            "monthly" => 1,
            "yearly" => 12,
            _ => throw new ArgumentException("BillingPeriod chỉ được là 'monthly' hoặc 'yearly'.")
        };

        if (period == "monthly" && (quantity < 1 || quantity > 12))
            throw new ArgumentException("Số lượng chu kỳ hàng tháng phải từ 1 đến 12.");
        if (period == "yearly" && (quantity < 1 || quantity > 3))
            throw new ArgumentException("Số lượng chu kỳ hàng năm phải từ 1 đến 3.");

        var unitPrice = period == "monthly" ? package.MonthlyPrice : package.YearlyPrice;
        if (unitPrice is null || unitPrice <= 0)
            throw new ArgumentException("Gói không có mức giá hợp lệ cho chu kỳ đã chọn.");

        var months = baseMonths * quantity;
        var gross = unitPrice.Value * quantity;
        var discountPct = period == "monthly"
            ? (quantity >= 6 ? 10m : quantity >= 3 ? 5m : 0m)
            : 0m;
        var discountAmount = Math.Round(gross * discountPct / 100m, 0, MidpointRounding.AwayFromZero);
        var net = gross - discountAmount;

        return new SubscriptionQuote(period, quantity, months, gross, discountPct, discountAmount, net);
    }

    public static string ValidatePaymentMethod(string? paymentMethod)
    {
        var method = paymentMethod?.Trim().ToLowerInvariant();
        if (method is not ("cash" or "bank_transfer"))
            throw new ArgumentException("PaymentMethod chỉ được là 'cash' hoặc 'bank_transfer'.");
        return method;
    }

    public static Subscription Create(
        Package package,
        Guid userId,
        string billingPeriod,
        string paymentMethod,
        DateTime startDate,
        int quantity = 1,
        string changeType = SubscriptionChangeTypes.New)
    {
        var quote = Quote(package, billingPeriod, quantity);
        var method = ValidatePaymentMethod(paymentMethod);
        return new Subscription
        {
            UserId = userId,
            PackageId = package.Id,
            BillingPeriod = quote.Period,
            DurationMonths = quote.Months,
            Quantity = quote.Quantity,
            ChangeType = changeType,
            TotalAmount = quote.NetAmount,
            DiscountPct = quote.DiscountPct,
            DiscountAmount = quote.DiscountAmount,
            PackageSnapshotJson = JsonSerializer.Serialize(new
            {
                package.Id,
                package.Name,
                package.PackageType,
                package.MonthlyPrice,
                package.YearlyPrice,
                SportIds = package.Sports.Select(x => x.SportId).ToArray()
            }),
            PaymentMethod = method,
            PaymentStatus = SubscriptionPaymentStatuses.Pending,
            StartDate = startDate.Date,
            EndDate = startDate.Date.AddMonths(quote.Months),
            AutoRenew = false,
            CreatedAt = DateTime.UtcNow
        };
    }
}
