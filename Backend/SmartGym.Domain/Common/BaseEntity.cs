namespace SmartGym.Domain.Common;

/// <summary>
/// Base class for entities identified by a UUID primary key.
/// </summary>
public abstract class BaseEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
}
