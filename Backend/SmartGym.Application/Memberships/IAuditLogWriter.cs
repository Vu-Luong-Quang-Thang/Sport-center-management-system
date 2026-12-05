using SmartGym.Domain.Entities;

namespace SmartGym.Application.Memberships;

public interface IAuditLogWriter
{
    void Add(AuditLog auditLog);
}
