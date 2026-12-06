using System.Text.Json;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Memberships;

internal static class SubscriptionFactory
{
    public static (int Months, decimal Amount, string PaymentMethod) ValidateAndQuote(Package package, string? billingPeriod, string? paymentMethod)
    {
        var period = billingPeriod?.Trim().ToLowerInvariant();
        var months = period switch
        {
            "monthly" => 1,
            "yearly" => 12,
            _ => throw new ArgumentException("BillingPeriod chỉ được là 'monthly' hoặc 'yearly'.")
        };

        var amount = period == "monthly" ? package.MonthlyPrice : package.YearlyPrice;
        if (amount is null || amount <= 0)
            throw new ArgumentException("Gói không có mức giá hợp lệ cho chu kỳ đã chọn.");

        var method = paymentMethod?.Trim().ToLowerInvariant();
        if (method is not ("cash" or "bank_transfer"))
            throw new ArgumentException("PaymentMethod chỉ được là 'cash' hoặc 'bank_transfer'.");
        return (months, amount.Value, method);
    }

    public static Subscription Create(Package package, Guid userId, string billingPeriod, string paymentMethod, DateTime startDate)
    {
        var (months, amount, method) = ValidateAndQuote(package, billingPeriod, paymentMethod);
        return new Subscription
        {
            UserId = userId,
            PackageId = package.Id,
            BillingPeriod = billingPeriod.Trim().ToLowerInvariant(),
            DurationMonths = months,
            TotalAmount = amount,
            DiscountPct = 0,
            DiscountAmount = 0,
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
            PaymentStatus = "pending",
            StartDate = startDate.Date,
            EndDate = startDate.Date.AddMonths(months),
            AutoRenew = false,
            CreatedAt = DateTime.UtcNow
        };
    }
}
