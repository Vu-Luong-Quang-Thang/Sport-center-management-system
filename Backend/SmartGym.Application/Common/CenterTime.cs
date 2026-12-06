namespace SmartGym.Application.Common;

/// <summary>
/// Converts UTC timestamps persisted in PostgreSQL into Vietnam operating time (UTC+7)
/// for user-facing display and notification formatting.
/// </summary>
public static class CenterTime
{
    private static readonly TimeZoneInfo Zone = ResolveZone();
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    public static DateTime ToLocal(DateTimeOffset value)
    {
        return TimeZoneInfo.ConvertTimeFromUtc(value.UtcDateTime, Zone);
    }

    public static DateTime ToLocal(DateTime value)
    {
        var utc = value.Kind == DateTimeKind.Utc
            ? value
            : value.Kind == DateTimeKind.Local
                ? value.ToUniversalTime()
                : DateTime.SpecifyKind(value, DateTimeKind.Utc);

        return TimeZoneInfo.ConvertTimeFromUtc(utc, Zone);
    }

    public static DateTimeOffset ToVietnamOffset(DateTimeOffset value)
    {
        return value.ToOffset(VietnamOffset);
    }

    private static TimeZoneInfo ResolveZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("SE Asia Standard Time");
        }
        catch (TimeZoneNotFoundException)
        {
            return TryResolveIanaOrFallback();
        }
        catch (InvalidTimeZoneException)
        {
            return TryResolveIanaOrFallback();
        }
    }

    private static TimeZoneInfo TryResolveIanaOrFallback()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");
        }
        catch
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById("Asia/Bangkok");
            }
            catch
            {
                return TimeZoneInfo.CreateCustomTimeZone("Vietnam", VietnamOffset, "UTC+07", "UTC+07");
            }
        }
    }
}
