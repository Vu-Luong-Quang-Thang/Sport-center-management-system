namespace SmartGym.Application.Memberships;

public readonly record struct UpgradeProrationResult(
    int TotalDays,
    int UsedDays,
    decimal UsedValue,
    decimal Credit);

public static class UpgradeProrationCalculator
{
    public static UpgradeProrationResult Calculate(
        decimal originalPaidAmount,
        DateTime startDate,
        DateTime endDate,
        DateTime today)
    {
        var start = startDate.Date;
        var end = endDate.Date;
        var currentDate = today.Date;
        var totalDays = Math.Max(1, (end - start).Days + 1);
        var usedDays = Math.Clamp((currentDate - start).Days + 1, 0, totalDays);
        var usedValue = decimal.Round(originalPaidAmount * usedDays / totalDays, 0, MidpointRounding.AwayFromZero);
        var credit = Math.Max(0m, originalPaidAmount - usedValue);

        return new UpgradeProrationResult(totalDays, usedDays, usedValue, credit);
    }
}
