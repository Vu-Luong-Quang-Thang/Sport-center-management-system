import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileText, Loader2, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { memberRevenueReportApi } from '../api/memberRevenueReportApi';
import type {
  MemberReportQuery,
  MemberReportResponse,
  ReportExportFormat,
  ReportGroupBy,
  ReportPackageOption,
  ReportSportOption,
} from '../types/memberRevenueReport';
import {
  formatDateVn,
  formatInteger,
  formatPercent,
  getMonthStartIso,
  getReportErrorMessage,
  getSubscriptionStatusBarColor,
  getVietnamTodayIso,
  getYearStartIso,
  shiftIsoDate,
} from './reportFormatters';

export interface MemberQueryState {
  query: MemberReportQuery;
  loading: boolean;
  hasInvalidRange: boolean;
}

interface MemberReportSectionProps {
  packages?: ReportPackageOption[];
  sports?: ReportSportOption[];
  refreshKey?: number;
  showExportActions?: boolean;
  onReportLoaded?: (report: MemberReportResponse, query: MemberReportQuery) => void;
  onQueryStateChange?: (state: MemberQueryState) => void;
}

type DatePresetKey = '7d' | '30d' | '90d' | 'month' | 'year' | 'custom';

const DONUT_COLORS = ['#059669', '#10b981', '#334155', '#64748b', '#94a3b8', '#cbd5e1'];
const CIRCUMFERENCE = 2 * Math.PI * 50;
const MAX_TOP_PACKAGES = 5;
const ITEMS_PER_PAGE = 7;

export function MemberReportSection({
  packages,
  sports,
  refreshKey = 0,
  showExportActions = true,
  onReportLoaded,
  onQueryStateChange,
}: MemberReportSectionProps = {}) {
  const todayIso = useMemo(() => getVietnamTodayIso(), []);

  const [preset, setPreset] = useState<DatePresetKey>('30d');
  const [fromDate, setFromDate] = useState(() => shiftIsoDate(todayIso, -29));
  const [toDate, setToDate] = useState(() => todayIso);
  const [groupBy, setGroupBy] = useState<ReportGroupBy>('day');
  const [expiringWithinDays, setExpiringWithinDays] = useState<number>(7);
  const [packageId, setPackageId] = useState('');
  const [sportId, setSportId] = useState('');

  const [internalPackages, setInternalPackages] = useState<ReportPackageOption[]>([]);
  const [internalSports, setInternalSports] = useState<ReportSportOption[]>([]);
  const [localRefreshTick, setLocalRefreshTick] = useState(0);
  const [exportingFormat, setExportingFormat] = useState<ReportExportFormat | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    variant: 'error' | 'success';
    message: string;
  } | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [report, setReport] = useState<MemberReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const onReportLoadedRef = useRef(onReportLoaded);
  const onQueryStateChangeRef = useRef(onQueryStateChange);

  useEffect(() => {
    onReportLoadedRef.current = onReportLoaded;
  }, [onReportLoaded]);

  useEffect(() => {
    onQueryStateChangeRef.current = onQueryStateChange;
  }, [onQueryStateChange]);

  const needsPackages = packages === undefined;
  const needsSports = sports === undefined;

  useEffect(() => {
    if (!needsPackages && !needsSports) {
      return;
    }

    const controller = new AbortController();
    void memberRevenueReportApi.getFilterOptions(controller.signal).then((opts) => {
      if (controller.signal.aborted) {
        return;
      }
      if (needsPackages) {
        setInternalPackages(opts.packages);
      }
      if (needsSports) {
        setInternalSports(opts.sports);
      }
    });

    return () => {
      controller.abort();
    };
  }, [localRefreshTick, needsPackages, needsSports, refreshKey]);

  const resolvedPackages = packages ?? internalPackages;
  const resolvedSports = sports ?? internalSports;

  const activeQuery = useMemo<MemberReportQuery>(
    () => ({
      from: fromDate,
      to: toDate,
      groupBy,
      expiringWithinDays,
      packageId: packageId || undefined,
      sportId: sportId || undefined,
    }),
    [expiringWithinDays, fromDate, groupBy, packageId, sportId, toDate],
  );

  const hasInvalidRange = fromDate > toDate;

  useEffect(() => {
    onQueryStateChangeRef.current?.({
      query: activeQuery,
      loading,
      hasInvalidRange,
    });
  }, [activeQuery, hasInvalidRange, loading]);

  const loadReport = useCallback(async () => {
    if (fromDate > toDate) {
      abortRef.current?.abort();
      setLoading(false);
      setErrorMsg('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;

    setLoading(true);
    setErrorMsg(null);
    setExportFeedback(null);

    try {
      const data = await memberRevenueReportApi.getMemberReport(activeQuery, controller.signal);
      if (controller.signal.aborted || requestId !== requestIdRef.current) {
        return;
      }
      setReport(data);
      setCurrentPage(1);
      onReportLoadedRef.current?.(data, activeQuery);
    } catch (error) {
      if (controller.signal.aborted || requestId !== requestIdRef.current) {
        return;
      }
      setReport(null);
      setErrorMsg(getReportErrorMessage(error, 'Không thể tải báo cáo hội viên và gói tập.'));
    } finally {
      if (!controller.signal.aborted && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [activeQuery, fromDate, toDate]);

  useEffect(() => {
    void loadReport();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadReport, localRefreshTick, refreshKey]);

  const handleExport = async (format: ReportExportFormat) => {
    if (fromDate > toDate) {
      setExportFeedback({
        variant: 'error',
        message: 'Ngày bắt đầu không được lớn hơn ngày kết thúc.',
      });
      return;
    }

    setExportingFormat(format);
    setExportFeedback(null);
    try {
      const fileName = await memberRevenueReportApi.downloadMemberReport(activeQuery, format);
      setExportFeedback({
        variant: 'success',
        message: `Đã xuất báo cáo hội viên (${fileName}).`,
      });
    } catch (error) {
      setExportFeedback({
        variant: 'error',
        message: getReportErrorMessage(error, 'Không thể xuất file báo cáo hội viên.'),
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const applyPreset = (nextPreset: Exclude<DatePresetKey, 'custom'>) => {
    setPreset(nextPreset);
    setToDate(todayIso);
    if (nextPreset === '7d') {
      setFromDate(shiftIsoDate(todayIso, -6));
      setGroupBy('day');
    } else if (nextPreset === '30d') {
      setFromDate(shiftIsoDate(todayIso, -29));
      setGroupBy('day');
    } else if (nextPreset === '90d') {
      setFromDate(shiftIsoDate(todayIso, -89));
      setGroupBy('week');
    } else if (nextPreset === 'month') {
      setFromDate(getMonthStartIso(todayIso));
      setGroupBy('day');
    } else {
      setFromDate(getYearStartIso(todayIso));
      setGroupBy('month');
    }
  };

  const expiringList = report?.expiringSoonSubscriptions ?? [];
  const totalItems = expiringList.length;
  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE) || 1;
  const paginatedExpiring = expiringList.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );

  const allPackages = report?.byPackage ?? [];
  const packageTotal = useMemo(
    () => allPackages.reduce((sum, p) => sum + p.activeSubscriptions, 0),
    [allPackages],
  );

  const packageBreakdown = useMemo(() => {
    if (allPackages.length <= MAX_TOP_PACKAGES) {
      return allPackages;
    }

    const topPackages = allPackages.slice(0, MAX_TOP_PACKAGES);
    const remainingPackages = allPackages.slice(MAX_TOP_PACKAGES);
    const otherActiveSubs = remainingPackages.reduce((sum, p) => sum + p.activeSubscriptions, 0);
    const otherTotalSubs = remainingPackages.reduce(
      (sum, p) => sum + p.totalSubscriptionsInPeriod,
      0,
    );
    const otherActiveMembers = remainingPackages.reduce((sum, p) => sum + p.activeMembers, 0);
    const otherSharePercent =
      packageTotal === 0 ? 0 : Math.round((otherActiveSubs / packageTotal) * 1000) / 10;

    return [
      ...topPackages,
      {
        packageId: '__other__',
        packageName: `Khác (${remainingPackages.length} gói)`,
        packageType: 'other',
        activeSubscriptions: otherActiveSubs,
        totalSubscriptionsInPeriod: otherTotalSubs,
        activeMembers: otherActiveMembers,
        sharePercent: otherSharePercent,
      },
    ];
  }, [allPackages, packageTotal]);

  const donutSegments = useMemo(() => {
    let offset = 0;
    return packageBreakdown.map((p, index) => {
      const share = packageTotal === 0 ? 0 : p.activeSubscriptions / packageTotal;
      const length = share * CIRCUMFERENCE;
      const segment = {
        ...p,
        length,
        offset,
        color: DONUT_COLORS[index % DONUT_COLORS.length],
      };
      offset += length;
      return segment;
    });
  }, [packageBreakdown, packageTotal]);

  // SVG Growth Line Chart geometry (live data-bound upgrade of Sport_Center-main SimpleLineChart)
  const timeline = report?.growthTimeline ?? [];
  const lineChart = useMemo(() => {
    const w = 310;
    const h = 120;
    const padX = 10;
    const padY = 12;
    const innerW = w - padX * 2;
    const innerH = h - padY * 2;

    if (timeline.length === 0) {
      return { w, h, memberPath: '', subPath: '', hasData: false };
    }

    const maxVal = Math.max(
      1,
      ...timeline.map((p) => Math.max(p.newMembers, p.newSubscriptions)),
    );

    const toX = (i: number) =>
      timeline.length === 1 ? padX + innerW / 2 : padX + (i / (timeline.length - 1)) * innerW;
    const toY = (v: number) => padY + innerH - (v / maxVal) * innerH;

    const buildPath = (values: number[]) =>
      values
        .map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`)
        .join(' ');

    const hasData = timeline.some((p) => p.newMembers > 0 || p.newSubscriptions > 0);
    return {
      w,
      h,
      memberPath: buildPath(timeline.map((p) => p.newMembers)),
      subPath: buildPath(timeline.map((p) => p.newSubscriptions)),
      hasData,
    };
  }, [timeline]);

  return (
    <div className="flex flex-col gap-5">
      {/* Compact Filter Strip */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#475569]">
            <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-600" />
            <span>Bộ lọc phân tích hội viên</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['7d', '7 ngày'],
                ['30d', '30 ngày'],
                ['90d', '90 ngày'],
                ['month', 'Tháng này'],
                ['year', 'Năm nay'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  preset === key
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'border border-[#e2e8f0] bg-[#f8fafc] text-[#64748b] hover:bg-slate-100 hover:text-[#0f172a]'
                }`}
              >
                {label}
              </button>
            ))}

            {showExportActions ? (
              <div className="flex flex-wrap items-center gap-1.5 sm:ml-1 sm:border-l sm:border-[#e2e8f0] sm:pl-2.5">
                <button
                  type="button"
                  onClick={() => void handleExport('pdf')}
                  disabled={exportingFormat !== null || loading}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0f172a] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {exportingFormat === 'pdf' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-rose-600" />
                  )}
                  <span>Xuất PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport('xlsx')}
                  disabled={exportingFormat !== null || loading}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0f172a] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {exportingFormat === 'xlsx' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                  ) : (
                    <Download className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                  <span>Xuất Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLocalRefreshTick((t) => t + 1)}
                  disabled={loading}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Làm mới</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 border-t border-[#f1f5f9] pt-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#64748b]">Từ ngày</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPreset('custom');
                setFromDate(e.target.value);
              }}
              className="w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-xs font-medium text-[#0f172a] focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#64748b]">Đến ngày</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setPreset('custom');
                setToDate(e.target.value);
              }}
              className="w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-xs font-medium text-[#0f172a] focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#64748b]">Nhóm theo</span>
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as ReportGroupBy)}
              className="w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-xs font-medium text-[#0f172a] focus:border-emerald-600 focus:bg-white focus:outline-none"
            >
              <option value="day">Theo ngày</option>
              <option value="week">Theo tuần</option>
              <option value="month">Theo tháng</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#64748b]">Sắp hết hạn trong</span>
            <select
              value={expiringWithinDays}
              onChange={(e) => setExpiringWithinDays(Number(e.target.value))}
              className="w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-xs font-medium text-[#0f172a] focus:border-emerald-600 focus:bg-white focus:outline-none"
            >
              <option value={7}>7 ngày tới</option>
              <option value={14}>14 ngày tới</option>
              <option value={30}>30 ngày tới</option>
              <option value={60}>60 ngày tới</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#64748b]">Gói tập</span>
            <select
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
              className="w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-xs font-medium text-[#0f172a] focus:border-emerald-600 focus:bg-white focus:outline-none"
            >
              <option value="">Tất cả gói tập</option>
              {resolvedPackages.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.name}
                  {!pkg.isActive ? ' (Ngừng bán)' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#64748b]">Bộ môn</span>
            <select
              value={sportId}
              onChange={(e) => setSportId(e.target.value)}
              className="w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-xs font-medium text-[#0f172a] focus:border-emerald-600 focus:bg-white focus:outline-none"
            >
              <option value="">Tất cả bộ môn</option>
              {resolvedSports.map((sport) => (
                <option key={sport.id} value={sport.id}>
                  {sport.name}
                  {!sport.isActive ? ' (Ngừng HĐ)' : ''}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {showExportActions && exportFeedback ? (
        <AlertBanner variant={exportFeedback.variant} message={exportFeedback.message} />
      ) : null}
      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-[#e2e8f0] bg-white py-20 text-sm text-[#64748b] shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Đang tổng hợp dữ liệu hội viên & gói tập...
        </div>
      ) : !report ? (
        <div className="rounded-xl border border-dashed border-[#cbd5e1] bg-white p-12 text-center text-sm text-[#64748b]">
          Chưa có dữ liệu báo cáo hội viên.
        </div>
      ) : (
        /* 2-Column Split — Exact Sport_Center-main ReportsTabMembers.tsx structure */
        <div className="flex flex-col gap-5 xl:flex-row">
          {/* Left Main Card: 3 Retention Tiles + Status Breakdown + Paginated Expiring Table */}
          <div className="flex min-w-0 flex-1 flex-col gap-6 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-base font-extrabold text-[#0f172a]">
                Tỷ lệ gia hạn & tình trạng hội viên
              </p>
              <span className="text-xs text-[#64748b]">
                {formatDateVn(report.fromDate)} → {formatDateVn(report.toDate)}
              </span>
            </div>

            {/* 3 Soft-Slate Stat Tiles (exact Sport_Center-main layout) */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1 rounded-xl bg-[#f8fafc] p-5">
                <span className="text-[12px] text-[#64748b]">Tỷ lệ giữ chân / gia hạn</span>
                <span className="text-[32px] leading-tight font-extrabold text-[#0f172a]">
                  {formatPercent(report.summary.renewalRatePercent)}
                </span>
                <span className="text-[12px] text-[#64748b]">
                  HV mua từ 2 gói trở lên
                </span>
              </div>

              <div className="flex flex-col gap-1 rounded-xl bg-[#f8fafc] p-5">
                <span className="text-[12px] text-[#64748b]">Hội viên đang có gói</span>
                <span className="text-[32px] leading-tight font-extrabold text-emerald-700">
                  {formatInteger(report.summary.membersWithActiveSubscription)}
                </span>
                <span className="text-[12px] text-[#64748b]">
                  {formatInteger(report.summary.activeSubscriptionsCount)} gói đang hiệu lực
                </span>
              </div>

              <div className="flex flex-col gap-1 rounded-xl bg-[#f8fafc] p-5">
                <span className="text-[12px] text-[#64748b]">Gói hết hạn / Chờ TT</span>
                <span className="text-[32px] leading-tight font-extrabold text-[#0f172a]">
                  {formatInteger(report.summary.expiredSubscriptionsCount)}
                </span>
                <span className="text-[12px] text-[#64748b]">
                  Chờ thanh toán: {formatInteger(report.summary.pendingSubscriptionsCount)} · Hủy:{' '}
                  {formatInteger(report.summary.cancelledSubscriptionsCount)}
                </span>
              </div>
            </div>

            {/* Compact Subscription Status Breakdown */}
            <div className="flex flex-col gap-2.5 border-t border-[#f1f5f9] pt-4">
              <p className="text-sm font-extrabold text-[#0f172a]">Phân bổ trạng thái gói tập</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {report.subscriptionStatusBreakdown.map((item) => (
                  <div key={item.status} className="flex flex-col gap-1 rounded-lg bg-[#f8fafc] px-3.5 py-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0f172a]">{item.displayName}</span>
                      <span className="font-bold text-[#475569]">
                        {formatInteger(item.count)} ({formatPercent(item.sharePercent)})
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e2e8f0]">
                      <div
                        style={{ width: `${Math.min(100, item.sharePercent)}%` }}
                        className={`h-full rounded-full ${getSubscriptionStatusBarColor(item.status)}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Expiring Soon Members Table with 7-row Pagination (exact Sport_Center-main style) */}
            <div className="flex flex-col border-t border-[#f1f5f9] pt-4">
              <p className="mb-3 text-base font-extrabold text-[#0f172a]">
                Hội viên sắp hết hạn ({report.expiringWithinDays} ngày tới)
              </p>

              <div className="overflow-x-auto">
                <div className="min-w-[500px]">
                  <div className="flex bg-[#f1f5f9] px-4 py-2.5 text-[12px] font-bold text-[#475569]">
                    <span className="flex-1">HỘI VIÊN</span>
                    <span className="w-[160px]">GÓI TẬP</span>
                    <span className="w-[115px]">HẾT HẠN</span>
                    <span className="w-[95px] text-right">CÒN LẠI</span>
                  </div>

                  {paginatedExpiring.length === 0 ? (
                    <div className="border-b border-[#e2e8f0] py-8 text-center text-sm text-[#64748b]">
                      Không có hội viên nào sắp hết hạn trong {report.expiringWithinDays} ngày tới.
                    </div>
                  ) : (
                    paginatedExpiring.map((m) => (
                      <div
                        key={m.subscriptionId}
                        className="flex items-center border-b border-[#e2e8f0] px-4 py-3 transition-colors hover:bg-slate-50"
                      >
                        <div className="min-w-0 flex-1 pr-3">
                          <p className="truncate text-sm font-semibold text-[#0f172a]">
                            {m.memberName}
                          </p>
                          <p className="truncate text-[11px] text-[#64748b]">
                            {[m.memberCode, m.phoneNumber ?? m.email].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        <span className="w-[160px] truncate pr-2 text-sm text-[#0f172a]">
                          {m.packageName}
                        </span>
                        <span className="w-[115px] text-[13px] text-[#64748b]">
                          {formatDateVn(m.endDate)}
                        </span>
                        <span className="w-[95px] text-right text-[13px] font-semibold text-slate-700">
                          {m.daysRemaining === 0 ? 'Hôm nay' : `${m.daysRemaining} ngày`}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Pagination (exact Sport_Center-main ReportsTabMembers pagination) */}
              {totalItems > ITEMS_PER_PAGE ? (
                <div className="flex select-none flex-wrap items-center justify-between gap-2 px-2 pt-4">
                  <span className="text-xs text-[#64748b]">
                    Hiển thị {(currentPage - 1) * ITEMS_PER_PAGE + 1} -{' '}
                    {Math.min(currentPage * ITEMS_PER_PAGE, totalItems)} trên tổng số {totalItems}{' '}
                    hội viên
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        currentPage === 1
                          ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300'
                          : 'cursor-pointer border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Trước
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNumber) => (
                      <button
                        key={pageNumber}
                        type="button"
                        onClick={() => setCurrentPage(pageNumber)}
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-xs font-medium transition-colors ${
                          currentPage === pageNumber
                            ? 'bg-emerald-600 font-bold text-white shadow-xs shadow-emerald-600/20'
                            : 'border border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {pageNumber}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        currentPage === totalPages
                          ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300'
                          : 'cursor-pointer border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Sau
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Right 360px Card: SVG Donut by Package + Live SVG Growth Line Chart */}
          <div className="flex shrink-0 flex-col gap-5 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-[0_8px_12px_rgba(24,33,58,0.06)] xl:w-[360px]">
            <p className="text-base font-extrabold text-[#0f172a]">Phân bổ theo loại gói</p>

            {packageBreakdown.length === 0 ? (
              <div className="rounded-lg bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
                Chưa có gói tập nào đang hoạt động.
              </div>
            ) : (
              <>
                <div className="flex h-36 items-center justify-center">
                  <div className="relative size-[130px]">
                    <svg
                      viewBox="0 0 130 130"
                      className="size-full"
                      role="img"
                      aria-label={`Biểu đồ phân bổ ${formatInteger(packageTotal)} gói tập hiệu lực theo loại gói`}
                    >
                      <circle
                        cx="65"
                        cy="65"
                        r="50"
                        fill="none"
                        stroke="#e2e8f0"
                        strokeWidth="16"
                      />
                      {donutSegments.map((segment) => (
                        <circle
                          key={segment.packageId ?? segment.packageName}
                          cx="65"
                          cy="65"
                          r="50"
                          fill="none"
                          stroke={segment.color}
                          strokeWidth="16"
                          strokeDasharray={`${segment.length} ${CIRCUMFERENCE - segment.length}`}
                          strokeDashoffset={-segment.offset}
                          transform="rotate(-90 65 65)"
                        />
                      ))}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[10px] text-[#64748b]">Gói hiệu lực</span>
                      <span className="text-[15px] font-extrabold text-[#0f172a] tabular-nums">
                        {formatInteger(packageTotal)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {donutSegments.map((segment) => (
                    <div
                      key={segment.packageId ?? segment.packageName}
                      className="flex items-center justify-between gap-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div
                          className="size-2 shrink-0 rounded-full"
                          style={{ background: segment.color }}
                        />
                        <span className="truncate text-[12px] text-[#0f172a]">
                          {segment.packageName}
                        </span>
                      </div>
                      <span className="shrink-0 text-[12px] font-bold text-[#0f172a] tabular-nums">
                        {formatPercent(segment.sharePercent)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Growth Trend SVG Line Chart (data-driven upgrade of SimpleLineChart) */}
            <div className="flex flex-col gap-3 border-t border-[#e2e8f0] pt-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-extrabold text-[#0f172a]">Xu hướng tăng trưởng</p>
                <span className="text-[11px] font-semibold text-emerald-700">
                  +{formatInteger(report.summary.newMembersInPeriod)} HV
                </span>
              </div>

              <div className="flex items-center gap-4 text-[11px] text-[#64748b]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  Hội viên mới
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-slate-700" />
                  Gói đăng ký mới
                </span>
              </div>

              {!lineChart.hasData ? (
                <div className="rounded-lg bg-[#f8fafc] py-8 text-center text-xs text-[#64748b]">
                  Chưa có lượt đăng ký mới trong kỳ chọn.
                </div>
              ) : (
                <div className="rounded-lg bg-[#f8fafc] p-2">
                  <svg
                    viewBox={`0 0 ${lineChart.w} ${lineChart.h}`}
                    className="h-[120px] w-full"
                    aria-label="Biểu đồ xu hướng tăng trưởng hội viên và gói tập"
                  >
                    <line
                      x1="10"
                      y1="108"
                      x2="300"
                      y2="108"
                      stroke="#cbd5e1"
                      strokeWidth="1"
                    />
                    <line
                      x1="10"
                      y1="60"
                      x2="300"
                      y2="60"
                      stroke="#e2e8f0"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <path
                      d={lineChart.subPath}
                      stroke="#334155"
                      strokeWidth="2.2"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={lineChart.memberPath}
                      stroke="#059669"
                      strokeWidth="2.5"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="mt-1 flex items-center justify-between px-1 text-[10px] text-[#94a3b8]">
                    <span>{timeline[0]?.label ?? ''}</span>
                    <span>{timeline[Math.floor(timeline.length / 2)]?.label ?? ''}</span>
                    <span>{timeline[timeline.length - 1]?.label ?? ''}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
