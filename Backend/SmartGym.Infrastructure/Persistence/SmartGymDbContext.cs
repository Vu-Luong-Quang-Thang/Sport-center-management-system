using Microsoft.EntityFrameworkCore;

namespace SmartGym.Infrastructure.Persistence;

/// <summary>
/// Shared Entity Framework Core DbContext targeting PostgreSQL (<c>public</c> schema).
/// <para>
/// Team convention to prevent merge conflicts:
/// 1. Do NOT add feature <see cref="DbSet{TEntity}"/> properties or inline mapping rules directly in this file.
/// 2. Add module DbSets in a sibling partial file: <c>SmartGymDbContext.&lt;Module&gt;.cs</c>.
/// 3. Add table/column mappings via <see cref="IEntityTypeConfiguration{TEntity}"/> classes under <c>Persistence/Configurations/&lt;Module&gt;/</c>
///    (auto-discovered by <c>ApplyConfigurationsFromAssembly</c>).
/// </para>
/// </summary>
public partial class SmartGymDbContext(DbContextOptions<SmartGymDbContext> options) : DbContext(options)
{
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasDefaultSchema("public");
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(SmartGymDbContext).Assembly);
        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
