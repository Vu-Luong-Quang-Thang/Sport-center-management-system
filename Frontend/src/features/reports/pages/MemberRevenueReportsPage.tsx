import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { MemberReportSection } from '../components/MemberReportSection';
import { RevenueReportSection } from '../components/RevenueReportSection';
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

  const activeRevenueQueryRef = useRef<RevenueReportQuery>({});
  const activeMemberQueryRef = useRef<MemberReportQuery>({});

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
    (report: RevenueReportResponse, query: RevenueReportQuery) => {
      setRevenueSummary(report.summary);
      activeRevenueQueryRef.current = query;
    },
    [],
  );

  const handleMemberLoaded = useCallback(
    (report: MemberReportResponse, query: MemberReportQuery) => {
      setMemberSummary(report.summary);
      setExpiringWindowDays(report.expiringWithinDays);
      activeMemberQueryRef.current = query;
    },
    [],
  );

  const handleTopExport = async (format: ReportExportFormat) => {
    setExportingFormat(format);
    setHeaderFeedback(null);
    try {
      const fileName = isMembersTab
        ? await memberRevenueReportApi.downloadMemberReport(activeMemberQueryRef.current, format)
        : await memberRevenueReportApi.downloadRevenueReport(activeRevenueQueryRef.current, format);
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
          <button
            type="button"
            onClick={() => void handleTopExport('pdf')}
            disabled={exportingFormat !== null}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-bold text-[#64748b] transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {exportingFormat === 'pdf' ? (
              <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
            ) : (
              <FileText className="h-4 w-4 text-rose-600" />
            )}
            <span>Xuất PDF</span>
          </button>

          <button
            type="button"
            onClick={() => void handleTopExport('xlsx')}
            disabled={exportingFormat !== null}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-bold text-[#64748b] transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {exportingFormat === 'xlsx' ? (
              <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
            ) : (
              <Download className="h-4 w-4 text-emerald-600" />
            )}
            <span>Xuất báo cáo Excel</span>
          </button>

          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-[18px] py-2.5 text-sm font-bold text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-700"
          >
            <RefreshCw className={`h-4 w-4 ${loadingHeadline ? 'animate-spin' : ''}`} />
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
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="truncate text-[26px] leading-tight font-extrabold text-[#0f172a]">
            {revenueSummary ? formatVndExact(revenueSummary.totalRevenue) : '--'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                revenueGrowth?.tone === 'negative'
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {revenueGrowth ? revenueGrowth.label : '--'}
            </span>
            <span className="truncate text-[13px] text-[#64748b]">
              kỳ trước: {revenueSummary ? formatVndExact(revenueSummary.previousPeriodRevenue) : '--'}
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#64748b]">Hội viên đang hoạt động</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="text-[26px] leading-tight font-extrabold text-[#0f172a]">
            {memberSummary ? `${formatInteger(memberSummary.totalMembers)} người` : '-- người'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
              {memberSummary ? `+${formatInteger(memberSummary.newMembersInPeriod)}` : '--'}
            </span>
            <span className="text-[13px] text-[#64748b]">hội viên mới trong kỳ</span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#64748b]">Hóa đơn & gói hiệu lực</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Receipt className="h-4 w-4" />
            </span>
          </div>
          <p className="text-[26px] leading-tight font-extrabold text-[#0f172a]">
            {memberSummary
              ? `${formatInteger(memberSummary.activeSubscriptionsCount)} gói`
              : '-- gói'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
              {revenueSummary ? `${formatInteger(revenueSummary.completedInvoiceCount)} HĐ` : '--'}
            </span>
            <span className="truncate text-[13px] text-[#64748b]">
              chờ thu: {revenueSummary ? formatVndExact(revenueSummary.pendingRevenue) : '--'}
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#64748b]">Tỷ lệ giữ chân</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Repeat className="h-4 w-4" />
            </span>
          </div>
          <p className="text-[26px] leading-tight font-extrabold text-[#0f172a]">
            {memberSummary ? formatPercent(memberSummary.renewalRatePercent) : '--%'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
              {memberSummary ? `${formatInteger(memberSummary.expiringSoonCount)} sắp hết hạn` : '--'}
            </span>
            <span className="text-[13px] text-[#64748b]">trong {expiringWindowDays} ngày tới</span>
          </div>
        </div>
      </div>

      {/* Underline Tabs — Sport_Center-main style (strictly Trí's 2 assigned Flow 3 tabs) */}
      <nav aria-label="Danh mục báo cáo" className="flex gap-6 border-b border-[#e2e8f0]">
        {REPORT_TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `pb-3 text-sm transition-colors ${
                isActive
                  ? 'border-b-2 border-emerald-600 font-bold text-emerald-600'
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
            />
          }
        />
        <Route path="*" element={<Navigate to="/reports" replace />} />
      </Routes>
    </div>
  );
}
