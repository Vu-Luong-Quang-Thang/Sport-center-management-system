import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  Download,
  FileText,
  Receipt,
  RefreshCw,
  Repeat,
  TrendingUp,
  Users,
} from 'lucide-react';
import { AlertBanner, Button, PageHeader, StatCard } from '@/components/ui';
import { memberRevenueReportApi } from '../api/memberRevenueReportApi';
import { MemberReportSection, type MemberQueryState } from '../components/MemberReportSection';
import { RevenueReportSection, type RevenueQueryState } from '../components/RevenueReportSection';
import {
  formatGrowthBadge,
  formatInteger,
  formatPercent,
  formatVndExact,
  getReportErrorMessage,
} from '../components/reportFormatters';
import type {
  MemberReportQuery,
  MemberReportResponse,
  ReportExportFormat,
  ReportPackageOption,
  ReportSportOption,
  RevenueReportQuery,
  RevenueReportResponse,
} from '../types/memberRevenueReport';

const REPORT_TABS = [
  { to: '/reports', label: 'Tổng quan doanh thu', icon: TrendingUp, end: true },
  { to: '/reports/members', label: 'Phân tích hội viên', icon: Users, end: false },
] as const;

export function MemberRevenueReportsPage() {
  const location = useLocation();
  const isMembersTab = location.pathname.startsWith('/reports/members');

  const [packages, setPackages] = useState<ReportPackageOption[]>([]);
  const [sports, setSports] = useState<ReportSportOption[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const [revenueSummary, setRevenueSummary] = useState<RevenueReportResponse['summary'] | null>(
    null,
  );
  const [memberSummary, setMemberSummary] = useState<MemberReportResponse['summary'] | null>(null);
  const [expiringWindowDays, setExpiringWindowDays] = useState<number>(7);
  const [loadingHeadline, setLoadingHeadline] = useState(true);

  const [exportingFormat, setExportingFormat] = useState<ReportExportFormat | null>(null);
  const [headerFeedback, setHeaderFeedback] = useState<{
    variant: 'error' | 'success' | 'info';
    message: string;
  } | null>(null);

  const [revenueQueryState, setRevenueQueryState] = useState<RevenueQueryState>({
    query: {},
    loading: true,
    hasInvalidRange: false,
  });
  const [memberQueryState, setMemberQueryState] = useState<MemberQueryState>({
    query: {},
    loading: true,
    hasInvalidRange: false,
  });

  const currentDateStr = useMemo(
    () =>
      new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoadingHeadline(true);

    void Promise.all([
      memberRevenueReportApi.getFilterOptions(controller.signal),
      memberRevenueReportApi.getRevenueReport({}, controller.signal).catch(() => null),
      memberRevenueReportApi.getMemberReport({}, controller.signal).catch(() => null),
    ]).then(([opts, rev, mem]) => {
      if (controller.signal.aborted) return;
      setPackages(opts.packages);
      setSports(opts.sports);
      if (rev) setRevenueSummary(rev.summary);
      if (mem) {
        setMemberSummary(mem.summary);
        setExpiringWindowDays(mem.expiringWithinDays);
      }
      setLoadingHeadline(false);
    });

    return () => controller.abort();
  }, [refreshTick]);

  const handleRevenueLoaded = useCallback(
    (report: RevenueReportResponse, _query: RevenueReportQuery) => {
      setRevenueSummary(report.summary);
    },
    [],
  );

  const handleMemberLoaded = useCallback(
    (report: MemberReportResponse, _query: MemberReportQuery) => {
      setMemberSummary(report.summary);
      setExpiringWindowDays(report.expiringWithinDays);
    },
    [],
  );

  const handleRevenueQueryStateChange = useCallback((state: RevenueQueryState) => {
    setRevenueQueryState(state);
  }, []);

  const handleMemberQueryStateChange = useCallback((state: MemberQueryState) => {
    setMemberQueryState(state);
  }, []);

  const activeTabLoading = isMembersTab ? memberQueryState.loading : revenueQueryState.loading;
  const activeTabInvalidRange = isMembersTab
    ? memberQueryState.hasInvalidRange
    : revenueQueryState.hasInvalidRange;
  const exportDisabled = exportingFormat !== null || activeTabLoading || activeTabInvalidRange;

  const handleTopExport = async (format: ReportExportFormat) => {
    if (activeTabLoading) {
      return;
    }

    if (activeTabInvalidRange) {
      setHeaderFeedback({
        variant: 'error',
        message: 'Ngày bắt đầu không được lớn hơn ngày kết thúc.',
      });
      return;
    }

    setExportingFormat(format);
    setHeaderFeedback(null);
    try {
      const fileName = isMembersTab
        ? await memberRevenueReportApi.downloadMemberReport(memberQueryState.query, format)
        : await memberRevenueReportApi.downloadRevenueReport(revenueQueryState.query, format);
      setHeaderFeedback({
        variant: 'success',
        message: `Đã xuất báo cáo thành công (${fileName}).`,
      });
    } catch (error) {
      setHeaderFeedback({
        variant: 'error',
        message: getReportErrorMessage(error, 'Không thể xuất file báo cáo.'),
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const revenueGrowth = revenueSummary
    ? formatGrowthBadge(revenueSummary.revenueGrowthPercent)
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Flow 3 · ${currentDateStr}`}
        title="Báo cáo Doanh thu & Hội viên"
        description="Phân tích doanh thu, gói tập và xu hướng tăng trưởng hội viên toàn trung tâm."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={exportingFormat === 'pdf'}
              disabled={exportDisabled}
              onClick={() => void handleTopExport('pdf')}
              leftIcon={<FileText className="h-4 w-4 text-[var(--scms-danger-text)]" />}
            >
              Xuất PDF
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={exportingFormat === 'xlsx'}
              disabled={exportDisabled}
              onClick={() => void handleTopExport('xlsx')}
              leftIcon={<Download className="h-4 w-4 text-[var(--scms-accent-text)]" />}
            >
              Xuất Excel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setRefreshTick((t) => t + 1)}
              leftIcon={
                <RefreshCw className={`h-4 w-4 ${loadingHeadline ? 'animate-spin' : ''}`} />
              }
            >
              Làm mới số liệu
            </Button>
          </div>
        }
      />

      {headerFeedback ? (
        <AlertBanner variant={headerFeedback.variant} message={headerFeedback.message} />
      ) : null}

      {/* 4 Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Doanh thu kỳ báo cáo"
          value={revenueSummary ? formatVndExact(revenueSummary.totalRevenue) : '--'}
          icon={TrendingUp}
          accent="lime"
          delta={revenueGrowth?.label}
          deltaTone={revenueGrowth?.tone ?? 'neutral'}
          hint={`Kỳ trước: ${revenueSummary ? formatVndExact(revenueSummary.previousPeriodRevenue) : '--'}`}
        />
        <StatCard
          label="Hội viên đang hoạt động"
          value={
            memberSummary
              ? `${formatInteger(memberSummary.activeAccountMembers)} người`
              : '-- người'
          }
          icon={Users}
          accent="sky"
          delta={
            memberSummary ? `+${formatInteger(memberSummary.newMembersInPeriod)} mới` : undefined
          }
          deltaTone="positive"
          hint={
            memberSummary
              ? `Tổng ${formatInteger(memberSummary.totalMembers)} hội viên`
              : 'Hội viên mới trong kỳ'
          }
        />
        <StatCard
          label="Hóa đơn & gói hiệu lực"
          value={
            memberSummary
              ? `${formatInteger(memberSummary.activeSubscriptionsCount)} gói`
              : '-- gói'
          }
          icon={Receipt}
          accent="orange"
          delta={
            revenueSummary
              ? `${formatInteger(revenueSummary.completedInvoiceCount)} HĐ`
              : undefined
          }
          deltaTone="positive"
          hint={`Chờ thu: ${revenueSummary ? formatVndExact(revenueSummary.pendingRevenue) : '--'}`}
        />
        <StatCard
          label="Tỷ lệ giữ chân"
          value={memberSummary ? formatPercent(memberSummary.renewalRatePercent) : '--%'}
          icon={Repeat}
          accent="amber"
          delta={
            memberSummary
              ? `${formatInteger(memberSummary.expiringSoonCount)} sắp hết hạn`
              : undefined
          }
          deltaTone={
            memberSummary && memberSummary.expiringSoonCount > 0 ? 'negative' : 'neutral'
          }
          hint={`Trong ${expiringWindowDays} ngày tới`}
        />
      </div>

      {/* Adaptive Pill Tab Bar */}
      <nav
        aria-label="Danh mục báo cáo"
        className="inline-flex flex-wrap gap-1 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-1"
      >
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 rounded-[var(--scms-radius-btn)] px-3.5 py-2 text-xs transition-colors ${
                  isActive
                    ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                    : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface)] hover:text-[var(--scms-text)]'
                }`
              }
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </NavLink>
          );
        })}
      </nav>

      {/* Tab content */}
      <Routes>
        <Route
          index
          element={
            <RevenueReportSection
              packages={packages}
              sports={sports}
              refreshKey={refreshTick}
              showExportActions={false}
              onReportLoaded={handleRevenueLoaded}
              onQueryStateChange={handleRevenueQueryStateChange}
            />
          }
        />
        <Route
          path="members"
          element={
            <MemberReportSection
              packages={packages}
              sports={sports}
              refreshKey={refreshTick}
              showExportActions={false}
              onReportLoaded={handleMemberLoaded}
              onQueryStateChange={handleMemberQueryStateChange}
            />
          }
        />
        <Route path="*" element={<Navigate to="/reports" replace />} />
      </Routes>
    </div>
  );
}
