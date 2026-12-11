import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  Download,
  FileText,
  Loader2,
  Receipt,
  RefreshCw,
  Repeat,
  TrendingUp,
  Users,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { memberRevenueReportApi } from '../api/memberRevenueReportApi';
import { BookingReportSection } from '../components/BookingReportSection';
import { ClassReportSection } from '../components/ClassReportSection';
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
  { to: '/reports', label: 'Tổng quan doanh thu', end: true },
  { to: '/reports/members', label: 'Phân tích hội viên', end: false },
  { to: '/reports/classes', label: 'Hiệu suất lớp học', end: false },
  { to: '/reports/bookings', label: 'Đối soát đặt lớp', end: false },
] as const;

export function MemberRevenueReportsPage() {
  const location = useLocation();
  const isMembersTab = location.pathname.startsWith('/reports/members');
  const isClassesTab = location.pathname.startsWith('/reports/classes');
  const isBookingsTab = location.pathname.startsWith('/reports/bookings');
  const showTopMemberRevenueExports = !isClassesTab && !isBookingsTab;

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
    <div className="flex flex-col gap-6">
      {/* Header — styled to match Sport_Center-main ReportsPage */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-[11px] font-extrabold tracking-[1.5px] text-emerald-600 uppercase">
            {currentDateStr}
          </p>
          <h1 className="mt-1 text-[28px] leading-tight font-extrabold text-[#0f172a]">
            Báo cáo Doanh thu & Hội viên
          </h1>
          <p className="mt-1 text-sm text-[#64748b]">
            Phân tích doanh thu, gói tập và xu hướng tăng trưởng hội viên toàn trung tâm.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {showTopMemberRevenueExports ? (
            <>
              <button
                type="button"
                onClick={() => void handleTopExport('pdf')}
                disabled={exportDisabled}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-bold text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0f172a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-55"
              >
                {exportingFormat === 'pdf' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" aria-hidden="true" />
                ) : (
                  <FileText className="h-4 w-4 text-rose-600" aria-hidden="true" />
                )}
                <span>Xuất PDF</span>
              </button>

              <button
                type="button"
                onClick={() => void handleTopExport('xlsx')}
                disabled={exportDisabled}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-bold text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0f172a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-55"
              >
                {exportingFormat === 'xlsx' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                )}
                <span>Xuất báo cáo Excel</span>
              </button>
            </>
          ) : null}

          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-[18px] py-2.5 text-sm font-bold text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
          >
            <RefreshCw
              className={`h-4 w-4 ${loadingHeadline ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Làm mới số liệu</span>
          </button>
        </div>
      </div>

      {headerFeedback ? (
        <AlertBanner variant={headerFeedback.variant} message={headerFeedback.message} />
      ) : null}

      {/* 4 Top KPI Cards — Sport_Center-main floating card aesthetic (strictly Member & Revenue scope) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#64748b]">Doanh thu kỳ báo cáo</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="truncate text-[26px] leading-tight font-extrabold text-[#0f172a] tabular-nums">
            {revenueSummary ? formatVndExact(revenueSummary.totalRevenue) : '--'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                revenueGrowth?.tone === 'negative'
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {revenueGrowth ? revenueGrowth.label : '--'}
            </span>
            <span className="truncate text-[13px] text-[#64748b] tabular-nums">
              kỳ trước: {revenueSummary ? formatVndExact(revenueSummary.previousPeriodRevenue) : '--'}
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#64748b]">Hội viên đang hoạt động</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-[26px] leading-tight font-extrabold text-[#0f172a] tabular-nums">
            {memberSummary
              ? `${formatInteger(memberSummary.activeAccountMembers)} người`
              : '-- người'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums">
              {memberSummary ? `+${formatInteger(memberSummary.newMembersInPeriod)} mới` : '--'}
            </span>
            <span className="truncate text-[13px] text-[#64748b] tabular-nums">
              {memberSummary
                ? `tổng ${formatInteger(memberSummary.totalMembers)} hội viên`
                : 'hội viên mới trong kỳ'}
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#64748b]">Hóa đơn & gói hiệu lực</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Receipt className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-[26px] leading-tight font-extrabold text-[#0f172a] tabular-nums">
            {memberSummary
              ? `${formatInteger(memberSummary.activeSubscriptionsCount)} gói`
              : '-- gói'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums">
              {revenueSummary ? `${formatInteger(revenueSummary.completedInvoiceCount)} HĐ` : '--'}
            </span>
            <span className="truncate text-[13px] text-[#64748b] tabular-nums">
              chờ thu: {revenueSummary ? formatVndExact(revenueSummary.pendingRevenue) : '--'}
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#64748b]">Tỷ lệ giữ chân</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Repeat className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-[26px] leading-tight font-extrabold text-[#0f172a] tabular-nums">
            {memberSummary ? formatPercent(memberSummary.renewalRatePercent) : '--%'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums">
              {memberSummary ? `${formatInteger(memberSummary.expiringSoonCount)} sắp hết hạn` : '--'}
            </span>
            <span className="text-[13px] text-[#64748b]">trong {expiringWindowDays} ngày tới</span>
          </div>
        </div>
      </div>

      {/* Underline Tabs — Sport_Center-main style */}
      <nav aria-label="Danh mục báo cáo" className="flex flex-wrap gap-6 border-b border-[#e2e8f0]">
        {REPORT_TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `rounded-t pb-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                isActive
                  ? 'border-b-2 border-emerald-600 font-bold text-emerald-700'
                  : 'font-medium text-[#64748b] hover:text-slate-800'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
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
        <Route
          path="classes"
          element={<ClassReportSection sports={sports} refreshKey={refreshTick} />}
        />
        <Route
          path="bookings"
          element={<BookingReportSection refreshKey={refreshTick} />}
        />
        <Route path="*" element={<Navigate to="/reports" replace />} />
      </Routes>
    </div>
  );
}
