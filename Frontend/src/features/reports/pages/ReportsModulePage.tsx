import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  Activity,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Receipt,
  RefreshCw,
  Repeat,
  Scale,
  TrendingUp,
  Users,
} from 'lucide-react';
import { AlertBanner, Button, PageHeader, StatCard } from '@/components/ui';
import { classBookingReportApi } from '../api/classBookingReportApi';
import { memberRevenueReportApi } from '../api/memberRevenueReportApi';
import { AuditLogsPanel } from '../components/AuditLogsPanel';
import {
  BookingReconciliationSection,
  type BookingReportQueryState,
} from '../components/BookingReconciliationSection';
import {
  ClassReportSection,
  type ClassReportQueryState,
} from '../components/ClassReportSection';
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
  BookingReportQuery,
  BookingReportSummary,
  ClassReportExportFormat,
  ClassReportQuery,
  ClassReportSummary,
  ReportFacilityOption,
} from '../types/classBookingReport';
import type {
  MemberReportQuery,
  MemberReportResponse,
  ReportPackageOption,
  ReportSportOption,
  RevenueReportQuery,
  RevenueReportResponse,
} from '../types/memberRevenueReport';

const REPORT_TABS = [
  { to: '/reports/revenue', label: 'Doanh thu', icon: TrendingUp },
  { to: '/reports/members', label: 'Hội viên', icon: Users },
  { to: '/reports/classes', label: 'Hiệu suất lớp', icon: Activity },
  { to: '/reports/reconciliation', label: 'Đối soát Booking', icon: Scale },
  { to: '/reports/audit-logs', label: 'Nhật ký hệ thống', icon: History },
] as const;

type ActiveReportTab = 'revenue' | 'members' | 'classes' | 'reconciliation' | 'audit-logs';

function resolveActiveTab(pathname: string): ActiveReportTab {
  if (pathname.startsWith('/reports/members')) return 'members';
  if (pathname.startsWith('/reports/classes')) return 'classes';
  if (pathname.startsWith('/reports/reconciliation')) return 'reconciliation';
  if (pathname.startsWith('/reports/audit-logs')) return 'audit-logs';
  return 'revenue';
}

export function ReportsModulePage() {
  const location = useLocation();
  const activeTab = resolveActiveTab(location.pathname);

  const [packages, setPackages] = useState<ReportPackageOption[]>([]);
  const [sports, setSports] = useState<ReportSportOption[]>([]);
  const [facilities, setFacilities] = useState<ReportFacilityOption[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const [revenueSummary, setRevenueSummary] = useState<RevenueReportResponse['summary'] | null>(
    null,
  );
  const [memberSummary, setMemberSummary] = useState<MemberReportResponse['summary'] | null>(null);
  const [expiringWindowDays, setExpiringWindowDays] = useState<number>(7);
  const [classSummary, setClassSummary] = useState<ClassReportSummary | null>(null);
  const [bookingSummary, setBookingSummary] = useState<BookingReportSummary | null>(null);
  const [loadingHeadline, setLoadingHeadline] = useState(true);

  const [exportingFormat, setExportingFormat] = useState<ClassReportExportFormat | null>(null);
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
  const [classQueryState, setClassQueryState] = useState<ClassReportQueryState>({
    query: {},
    loading: false,
    hasInvalidRange: false,
  });
  const [bookingQueryState, setBookingQueryState] = useState<BookingReportQueryState>({
    query: {},
    loading: false,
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
      classBookingReportApi.getFacilityOptions(controller.signal),
      memberRevenueReportApi.getRevenueReport({}, controller.signal).catch(() => null),
      memberRevenueReportApi.getMemberReport({}, controller.signal).catch(() => null),
    ]).then(([opts, facOpts, rev, mem]) => {
      if (controller.signal.aborted) return;
      setPackages(opts.packages);
      setSports(opts.sports);
      setFacilities(facOpts);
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
    (report: RevenueReportResponse, query: RevenueReportQuery) => {
      setRevenueSummary(report.summary);
      void memberRevenueReportApi
        .getMemberReport({ from: query.from, to: query.to })
        .then((mem) => {
          setMemberSummary(mem.summary);
          setExpiringWindowDays(mem.expiringWithinDays);
        })
        .catch(() => {});
    },
    [],
  );

  const handleMemberLoaded = useCallback(
    (report: MemberReportResponse, query: MemberReportQuery) => {
      setMemberSummary(report.summary);
      setExpiringWindowDays(report.expiringWithinDays);
      void memberRevenueReportApi
        .getRevenueReport({ from: query.from, to: query.to })
        .then((rev) => setRevenueSummary(rev.summary))
        .catch(() => {});
    },
    [],
  );

  const handleClassLoaded = useCallback(
    (report: ClassReportSummary, _query: ClassReportQuery) => {
      setClassSummary(report);
    },
    [],
  );

  const handleBookingLoaded = useCallback(
    (report: BookingReportSummary, _query: BookingReportQuery) => {
      setBookingSummary(report);
    },
    [],
  );

  const handleRevenueQueryStateChange = useCallback((state: RevenueQueryState) => {
    setRevenueQueryState(state);
  }, []);

  const handleMemberQueryStateChange = useCallback((state: MemberQueryState) => {
    setMemberQueryState(state);
  }, []);

  const handleClassQueryStateChange = useCallback((state: ClassReportQueryState) => {
    setClassQueryState(state);
  }, []);

  const handleBookingQueryStateChange = useCallback((state: BookingReportQueryState) => {
    setBookingQueryState(state);
  }, []);

  const activeTabLoading =
    activeTab === 'members'
      ? memberQueryState.loading
      : activeTab === 'classes'
        ? classQueryState.loading
        : activeTab === 'reconciliation'
          ? bookingQueryState.loading
          : revenueQueryState.loading;

  const activeTabInvalidRange =
    activeTab === 'members'
      ? memberQueryState.hasInvalidRange
      : activeTab === 'classes'
        ? classQueryState.hasInvalidRange
        : activeTab === 'reconciliation'
          ? bookingQueryState.hasInvalidRange
          : revenueQueryState.hasInvalidRange;

  const exportDisabled = exportingFormat !== null || activeTabLoading || activeTabInvalidRange;

  const handleTopExport = async (format: ClassReportExportFormat) => {
    if (activeTab === 'audit-logs' || activeTabLoading) return;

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
      let fileName: string;
      if (activeTab === 'members' && format !== 'csv') {
        fileName = await memberRevenueReportApi.downloadMemberReport(
          memberQueryState.query,
          format,
        );
      } else if (activeTab === 'classes') {
        fileName = await classBookingReportApi.downloadClassReport(classQueryState.query, format);
      } else if (activeTab === 'reconciliation') {
        fileName = await classBookingReportApi.downloadBookingReportCsv(bookingQueryState.query);
      } else if (format !== 'csv') {
        fileName = await memberRevenueReportApi.downloadRevenueReport(
          revenueQueryState.query,
          format,
        );
      } else {
        return;
      }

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

  const showPdfExcel =
    activeTab === 'revenue' || activeTab === 'members' || activeTab === 'classes';
  const showCsv = activeTab === 'classes' || activeTab === 'reconciliation';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Báo cáo & Phân tích · ${currentDateStr}`}
        title="Báo cáo & Nhật ký hệ thống"
        description="Trung tâm phân tích doanh thu thực thu, tăng trưởng hội viên, hiệu suất lớp học, đối soát đặt lớp và nhật ký kiểm toán toàn trung tâm."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {showPdfExcel ? (
              <>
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
                  leftIcon={<FileSpreadsheet className="h-4 w-4 text-[var(--scms-accent-text)]" />}
                >
                  Xuất Excel
                </Button>
              </>
            ) : null}
            {showCsv ? (
              <Button
                variant="secondary"
                size="sm"
                loading={exportingFormat === 'csv'}
                disabled={exportDisabled}
                onClick={() => void handleTopExport('csv')}
                leftIcon={<Download className="h-4 w-4 text-[var(--scms-info-text)]" />}
              >
                Xuất CSV
              </Button>
            ) : null}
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

      {/* Executive KPI Strip */}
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
          label={
            activeTab === 'classes' && classSummary
              ? 'Công suất lớp học'
              : activeTab === 'reconciliation' && bookingSummary
                ? 'Đối soát đặt lớp'
                : 'Hóa đơn & gói hiệu lực'
          }
          value={
            activeTab === 'classes' && classSummary
              ? formatPercent(classSummary.occupancyPercent)
              : activeTab === 'reconciliation' && bookingSummary
                ? `${formatInteger(bookingSummary.total)} lượt`
                : memberSummary
                  ? `${formatInteger(memberSummary.activeSubscriptionsCount)} gói`
                  : '-- gói'
          }
          icon={
            activeTab === 'classes'
              ? Activity
              : activeTab === 'reconciliation'
                ? Scale
                : Receipt
          }
          accent="orange"
          delta={
            activeTab === 'classes' && classSummary
              ? `${formatInteger(classSummary.activeClasses)} lớp mở`
              : activeTab === 'reconciliation' && bookingSummary
                ? bookingSummary.discrepancyClassesCount > 0
                  ? `${bookingSummary.discrepancyClassesCount} lệch`
                  : 'Khớp 100%'
                : revenueSummary
                  ? `${formatInteger(revenueSummary.completedInvoiceCount)} HĐ`
                  : undefined
          }
          deltaTone={
            activeTab === 'reconciliation' &&
            bookingSummary &&
            bookingSummary.discrepancyClassesCount > 0
              ? 'negative'
              : 'positive'
          }
          hint={
            activeTab === 'classes' && classSummary
              ? `${formatInteger(classSummary.currentEnrolled)}/${formatInteger(classSummary.capacity)} chỗ`
              : activeTab === 'reconciliation' && bookingSummary
                ? `Tỷ lệ hủy: ${formatPercent(bookingSummary.cancellationRatePercent)}`
                : `Chờ thu: ${revenueSummary ? formatVndExact(revenueSummary.pendingRevenue) : '--'}`
          }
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

      {/* Unified Adaptive 5-Tab Segmented Navigation */}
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

      {/* Nested Report Routes */}
      <Routes>
        <Route index element={<Navigate to="/reports/revenue" replace />} />
        <Route path="member-revenue" element={<Navigate to="/reports/revenue" replace />} />
        <Route
          path="revenue"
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
        <Route
          path="classes"
          element={
            <ClassReportSection
              sports={sports}
              facilities={facilities}
              refreshKey={refreshTick}
              showExportActions={false}
              onReportLoaded={handleClassLoaded}
              onQueryStateChange={handleClassQueryStateChange}
            />
          }
        />
        <Route
          path="reconciliation"
          element={
            <BookingReconciliationSection
              refreshKey={refreshTick}
              showExportActions={false}
              onReportLoaded={handleBookingLoaded}
              onQueryStateChange={handleBookingQueryStateChange}
            />
          }
        />
        <Route path="audit-logs" element={<AuditLogsPanel refreshKey={refreshTick} />} />
        <Route path="*" element={<Navigate to="/reports/revenue" replace />} />
      </Routes>
    </div>
  );
}
