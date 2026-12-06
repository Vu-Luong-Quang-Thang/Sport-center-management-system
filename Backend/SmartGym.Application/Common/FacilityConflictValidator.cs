using SmartGym.Domain.Bookings;

namespace SmartGym.Application.Common;

/// <summary>
/// Shared validation helpers for checking whether scheduled classes occupy a facility slot
/// or exceed capacity limits.
/// </summary>
public static class FacilityConflictValidator
{
    /// <summary>
    /// Returns true if the class is active and not pending/rejected, meaning it actively occupies facility capacity.
    /// </summary>
    public static bool IsBlockingClass(GroupClass item)
    {
        ArgumentNullException.ThrowIfNull(item);

        if (!item.Status)
        {
            return false;
        }

        var approvalStatus = item.ApprovalStatus?.Trim();
        return !string.Equals(approvalStatus, "pending", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(approvalStatus, "rejected", StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Returns true when two time intervals [startA, endA) and [startB, endB) overlap.
    /// </summary>
    public static bool IntervalsOverlap(
        DateTimeOffset startA,
        DateTimeOffset endA,
        DateTimeOffset startB,
        DateTimeOffset endB)
    {
        return startA < endB && startB < endA;
    }

    /// <summary>
    /// Validates a requested class slot against overlapping blocking classes at the same facility.
    /// </summary>
    public static string? ValidateSlot(
        IEnumerable<GroupClass> overlappingClasses,
        int requestedCapacity,
        int maxConcurrentClasses = 1,
        int? totalCapacity = null)
    {
        if (requestedCapacity <= 0)
        {
            return "Sĩ số lớp phải lớn hơn 0.";
        }

        if (maxConcurrentClasses < 1)
        {
            return "Giới hạn số lớp đồng thời phải lớn hơn hoặc bằng 1.";
        }

        if (totalCapacity is > 0 && requestedCapacity > totalCapacity.Value)
        {
            return $"Sĩ số lớp ({requestedCapacity}) vượt quá tổng sức chứa của cơ sở ({totalCapacity.Value} người).";
        }

        var blocking = overlappingClasses.Where(IsBlockingClass).ToList();
        if (maxConcurrentClasses == 1 && blocking.Count > 0)
        {
            var firstName = string.IsNullOrWhiteSpace(blocking[0].ClassName) ? "khác" : blocking[0].ClassName;
            return $"Cơ sở đã được sử dụng bởi lớp '{firstName}' trong khung giờ này.";
        }

        if (blocking.Count + 1 > maxConcurrentClasses)
        {
            return $"Cơ sở đã đạt giới hạn {maxConcurrentClasses} lớp học cùng khung giờ.";
        }

        var occupiedCapacity = blocking.Sum(item => item.Capacity);
        if (totalCapacity is > 0 && occupiedCapacity + requestedCapacity > totalCapacity.Value)
        {
            return $"Tổng sĩ số các lớp cùng giờ vượt sức chứa {totalCapacity.Value} người của cơ sở.";
        }

        return null;
    }
}
