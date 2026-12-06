using SmartGym.Domain.Common;

namespace SmartGym.Domain.Entities;

/// <summary>
/// Sports center branch or facility record mapped to <c>public.facilities</c>.
/// </summary>
public sealed class Facility : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = "Chưa cập nhật";
    public string? Hotline { get; set; }
    public string? ImageUrl { get; set; }
    public bool Status { get; set; } = true;
}
