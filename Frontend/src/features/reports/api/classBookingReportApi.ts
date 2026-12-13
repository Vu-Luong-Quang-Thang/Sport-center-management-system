import { apiClient } from '@/lib/apiClient';
import { triggerBlobDownload } from './memberRevenueReportApi';
import type {
  BookingReportQuery,
  BookingReportSummary,
  ClassReportExportFormat,
  ClassReportQuery,
  ClassReportSummary,
  ReportFacilityOption,
} from '../types/classBookingReport';

function buildClassReportParams(query: ClassReportQuery) {
  return {
    from: query.from || undefined,
    to: query.to || undefined,
    sportId: query.sportId || undefined,
    facilityId: query.facilityId || undefined,
    room: query.room?.trim() || undefined,
    approvalStatus: query.approvalStatus || undefined,
  };
}

function buildBookingReportParams(query: BookingReportQuery) {
  return {
    from: query.from || undefined,
    to: query.to || undefined,
  };
}

export const classBookingReportApi = {
  getClassReport(
    query: ClassReportQuery = {},
    signal?: AbortSignal,
  ): Promise<ClassReportSummary> {
    return apiClient.get<ClassReportSummary>('/api/reports/classes', {
      query: buildClassReportParams(query),
      signal,
    });
  },

  async downloadClassReport(
    query: ClassReportQuery,
    format: ClassReportExportFormat,
  ): Promise<string> {
    const blob = await apiClient.getBlob('/api/reports/classes/export', {
      query: {
        ...buildClassReportParams(query),
        format,
      },
    });
    const stamp = `${(query.from ?? 'start').replaceAll('-', '')}-${(query.to ?? 'end').replaceAll('-', '')}`;
    const fileName = `smartgym-class-report-${stamp}.${format}`;
    triggerBlobDownload(blob, fileName);
    return fileName;
  },

  getBookingReport(
    query: BookingReportQuery = {},
    signal?: AbortSignal,
  ): Promise<BookingReportSummary> {
    return apiClient.get<BookingReportSummary>('/api/reports/bookings', {
      query: buildBookingReportParams(query),
      signal,
    });
  },

  async downloadBookingReportCsv(query: BookingReportQuery = {}): Promise<string> {
    const blob = await apiClient.getBlob('/api/reports/bookings.csv', {
      query: buildBookingReportParams(query),
    });
    const stamp = `${(query.from ?? 'start').replaceAll('-', '')}-${(query.to ?? 'end').replaceAll('-', '')}`;
    const fileName = `smartgym-booking-reconciliation-${stamp}.csv`;
    triggerBlobDownload(blob, fileName);
    return fileName;
  },

  getFacilityOptions(signal?: AbortSignal): Promise<ReportFacilityOption[]> {
    return apiClient
      .get<ReportFacilityOption[]>('/api/facilities', {
        query: { includeInactive: true },
        signal,
      })
      .catch(() => [] as ReportFacilityOption[]);
  },
};
