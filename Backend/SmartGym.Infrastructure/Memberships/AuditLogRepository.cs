using SmartGym.Application.Memberships;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Memberships;

public sealed class AuditLogRepository(SmartGymDbContext dbContext) : IAuditLogWriter
{
    public void Add(AuditLog auditLog) => dbContext.AuditLogs.Add(auditLog);
}
