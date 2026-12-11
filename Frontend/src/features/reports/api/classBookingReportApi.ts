import { apiClient } from '@/lib/apiClient';
import { triggerBlobDownload } from './memberRevenueReportApi';
import type {
  AuditLogPage,
  AuditLogQuery,
  BookingReportQuery,
  BookingReportSummary,
  ClassReportExportFormat,
  ClassReportQuery,
  ClassReportSummary,
} from '../types/classBookingReport';

function buildClassParams(query: ClassReportQuery) {
  return {
    from: query.from || undefined,
    to: query.to || undefined,
    sportId: query.sportId || undefined,
    facilityId: query.facilityId || undefined,
    room: query.room?.trim() || undefined,
    approvalStatus: query.approvalStatus || undefined,
  };
}

export const classBookingReportApi = {
  getClassReport(query: ClassReportQuery, signal?: AbortSignal): Promise<ClassReportSummary> {
    return apiClient.get<ClassReportSummary>('/api/reports/classes', {
      query: buildClassParams(query),
      signal,
    });
  },

  async downloadClassReport(
    query: ClassReportQuery,
    format: ClassReportExportFormat,
  ): Promise<string> {
    const blob = await apiClient.getBlob('/api/reports/classes/export', {
      query: {
        ...buildClassParams(query),
        format,
      },
    });
    const stamp = `${(query.from ?? 'start').replaceAll('-', '')}-${(query.to ?? 'end').replaceAll('-', '')}`;
    const fileName = `smartgym-class-report-${stamp}.${format}`;
    triggerBlobDownload(blob, fileName);
    return fileName;
  },

  getBookingReport(query: BookingReportQuery, signal?: AbortSignal): Promise<BookingReportSummary> {
    return apiClient.get<BookingReportSummary>('/api/reports/bookings', {
      query: {
        from: query.from || undefined,
        to: query.to || undefined,
      },
      signal,
    });
  },

  async downloadBookingReportCsv(query: BookingReportQuery): Promise<string> {
    const blob = await apiClient.getBlob('/api/reports/bookings.csv', {
      query: {
        from: query.from || undefined,
        to: query.to || undefined,
      },
    });
    const stamp = `${(query.from ?? 'start').replaceAll('-', '')}-${(query.to ?? 'end').replaceAll('-', '')}`;
    const fileName = `smartgym-booking-report-${stamp}.csv`;
    triggerBlobDownload(blob, fileName);
    return fileName;
  },

  getAuditLogs(query: AuditLogQuery, signal?: AbortSignal): Promise<AuditLogPage> {
    return apiClient.get<AuditLogPage>('/api/audit-logs', {
      query: {
        entityType: query.entityType?.trim() || undefined,
        action: query.action?.trim() || undefined,
        actorId: query.actorId?.trim() || undefined,
        from: query.from || undefined,
        to: query.to || undefined,
        page: query.page,
        pageSize: query.pageSize,
      },
      signal,
    });
  },
};
