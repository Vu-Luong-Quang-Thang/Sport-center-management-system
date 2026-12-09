import { apiClient } from '@/lib/apiClient';
import type {
  MemberReportQuery,
  MemberReportResponse,
  ReportExportFormat,
  ReportPackageOption,
  ReportSportOption,
  RevenueReportQuery,
  RevenueReportResponse,
} from '../types/memberRevenueReport';

function buildRevenueParams(query: RevenueReportQuery) {
  return {
    from: query.from,
    to: query.to,
    groupBy: query.groupBy,
    paymentMethod: query.paymentMethod || undefined,
    packageId: query.packageId || undefined,
    sportId: query.sportId || undefined,
  };
}

function buildMemberParams(query: MemberReportQuery) {
  return {
    from: query.from,
    to: query.to,
    groupBy: query.groupBy,
    expiringWithinDays: query.expiringWithinDays,
    packageId: query.packageId || undefined,
    sportId: query.sportId || undefined,
  };
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const memberRevenueReportApi = {
  getRevenueReport(
    query: RevenueReportQuery,
    signal?: AbortSignal,
  ): Promise<RevenueReportResponse> {
    return apiClient.get<RevenueReportResponse>('/api/reports/revenue', {
      query: buildRevenueParams(query),
      signal,
    });
  },

  async downloadRevenueReport(
    query: RevenueReportQuery,
    format: ReportExportFormat,
  ): Promise<string> {
    const blob = await apiClient.getBlob('/api/reports/revenue/export', {
      query: {
        ...buildRevenueParams(query),
        format,
      },
    });
    const stamp = `${(query.from ?? 'start').replaceAll('-', '')}-${(query.to ?? 'end').replaceAll('-', '')}`;
    const fileName = `smartgym-revenue-report-${stamp}.${format}`;
    triggerBlobDownload(blob, fileName);
    return fileName;
  },

  getMemberReport(
    query: MemberReportQuery,
    signal?: AbortSignal,
  ): Promise<MemberReportResponse> {
    return apiClient.get<MemberReportResponse>('/api/reports/members', {
      query: buildMemberParams(query),
      signal,
    });
  },

  async downloadMemberReport(
    query: MemberReportQuery,
    format: ReportExportFormat,
  ): Promise<string> {
    const blob = await apiClient.getBlob('/api/reports/members/export', {
      query: {
        ...buildMemberParams(query),
        format,
      },
    });
    const stamp = `${(query.from ?? 'start').replaceAll('-', '')}-${(query.to ?? 'end').replaceAll('-', '')}`;
    const fileName = `smartgym-member-report-${stamp}.${format}`;
    triggerBlobDownload(blob, fileName);
    return fileName;
  },

  async getFilterOptions(signal?: AbortSignal): Promise<{
    packages: ReportPackageOption[];
    sports: ReportSportOption[];
  }> {
    const [packages, sports] = await Promise.all([
      apiClient
        .get<ReportPackageOption[]>('/api/packages/manage', { signal })
        .catch(() => [] as ReportPackageOption[]),
      apiClient
        .get<ReportSportOption[]>('/api/sports', {
          query: { includeInactive: true },
          signal,
        })
        .catch(() => [] as ReportSportOption[]),
    ]);

    return { packages, sports };
  },
};
