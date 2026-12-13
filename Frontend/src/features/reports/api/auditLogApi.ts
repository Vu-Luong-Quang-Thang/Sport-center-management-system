import { apiClient } from '@/lib/apiClient';
import type { AuditLogPagedResult, AuditLogQuery } from '../types/auditLog';

export const auditLogApi = {
  list(query: AuditLogQuery = {}): Promise<AuditLogPagedResult> {
    return apiClient.get<AuditLogPagedResult>('/api/audit-logs', {
      query: {
        entityType: query.entityType,
        action: query.action,
        actorId: query.actorId,
        from: query.from,
        to: query.to,
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 20,
      },
    });
  },
};

