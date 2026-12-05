namespace SmartGym.Domain.Entities;

/// <summary>
/// Person 2 navigation properties for coach and staff profile workflows.
/// Keep the core users-table columns in User.cs.
/// </summary>
public partial class User
{
    public Coach? Coach { get; set; }
    public CoachProfile? CoachProfile { get; set; }
    public ICollection<Subscription> Subscriptions { get; set; } = new List<Subscription>();
}
