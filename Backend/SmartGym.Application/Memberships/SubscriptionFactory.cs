using System.Text.Json;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Memberships;

internal static class SubscriptionFactory
{
    public static (int Months, int Quantity, decimal UnitAmount, decimal Amount, decimal DiscountPct, decimal DiscountAmount, string PaymentMethod) ValidateAndQuote(Package package, string? billingPeriod, string? paymentMethod, int quantity = 1)
    {
        var period = billingPeriod?.Trim().ToLowerInvariant();
        var months = period switch
        {
            "monthly" => 1,
            "yearly" => 12,
            _ => throw new ArgumentException("BillingPeriod chỉ được là 'monthly' hoặc 'yearly'.")
        };

        var maximumQuantity = period == "monthly" ? 12 : 3;
        if (quantity < 1 || quantity > maximumQuantity)
            throw new ArgumentException($"Số lượng chu kỳ {period} phải từ 1 đến {maximumQuantity}.");

        var amount = period == "monthly" ? package.MonthlyPrice : package.YearlyPrice;
        if (amount is null || amount <= 0)
            throw new ArgumentException("Gói không có mức giá hợp lệ cho chu kỳ đã chọn.");

        var discountPct = period == "monthly"
            ? quantity >= 6 ? 10m : quantity >= 3 ? 5m : 0m
            : 0m;
        var gross = amount.Value * quantity;
        var discountAmount = decimal.Round(gross * discountPct / 100m, 2, MidpointRounding.AwayFromZero);
        var method = paymentMethod?.Trim().ToLowerInvariant();
        if (method is not ("cash" or "bank_transfer"))
            throw new ArgumentException("PaymentMethod chỉ được là 'cash' hoặc 'bank_transfer'.");
        return (months * quantity, quantity, amount.Value, gross - discountAmount, discountPct, discountAmount, method);
    }

    public static Subscription Create(Package package, Guid userId, string billingPeriod, string paymentMethod, DateTime startDate, int quantity = 1, string changeType = "new", Guid? previousSubscriptionId = null, decimal creditApplied = 0m)
    {
        var normalizedChangeType = SubscriptionChangeTypes.Normalize(changeType);
        if (!SubscriptionChangeTypes.IsSupported(normalizedChangeType))
            throw new ArgumentException("ChangeType subscription không hợp lệ.");
        if (previousSubscriptionId == Guid.Empty)
            throw new ArgumentException("PreviousSubscriptionId không hợp lệ.");
        if ((normalizedChangeType is SubscriptionChangeTypes.Renew or SubscriptionChangeTypes.Upgrade or SubscriptionChangeTypes.Downgrade)
            != previousSubscriptionId.HasValue)
            throw new ArgumentException("PreviousSubscriptionId bắt buộc với gia hạn/nâng cấp/hạ cấp và không được dùng cho đăng ký mới.");
        var (months, count, unitAmount, amount, discountPct, discountAmount, method) = ValidateAndQuote(package, billingPeriod, paymentMethod, quantity);
        if (creditApplied < 0 || creditApplied > amount)
            throw new ArgumentException("Giá trị khấu trừ không hợp lệ.");
        return new Subscription
        {
            UserId = userId,
            PackageId = package.Id,
            BillingPeriod = billingPeriod.Trim().ToLowerInvariant(),
            DurationMonths = months,
            Quantity = count,
            ChangeType = normalizedChangeType!,
            PreviousSubscriptionId = previousSubscriptionId,
            CreditApplied = creditApplied,
            TotalAmount = amount - creditApplied,
            DiscountPct = discountPct,
            DiscountAmount = discountAmount,
            PackageSnapshotJson = JsonSerializer.Serialize(new
            {
                package.Id,
                package.Name,
                package.PackageType,
                package.MonthlyPrice,
                package.YearlyPrice,
                SportIds = package.Sports.Select(x => x.SportId).ToArray(),
                Quantity = count,
                UnitPrice = unitAmount,
                DiscountPct = discountPct,
                CreditApplied = creditApplied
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
