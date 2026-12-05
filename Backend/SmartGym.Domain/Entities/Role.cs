namespace SmartGym.Domain.Entities;

/// <summary>
/// RBAC role entity mapped to <c>public.roles</c>.
/// </summary>
public partial class Role
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = null!;
    public string? Description { get; set; }

    public ICollection<User> Users { get; set; } = new List<User>();
}
