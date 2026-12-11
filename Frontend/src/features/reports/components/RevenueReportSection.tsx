import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileText, Loader2, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { memberRevenueReportApi } from '../api/memberRevenueReportApi';
import type {
  ReportExportFormat,
  ReportGroupBy,
  ReportPackageOption,
  ReportSportOption,
  RevenueReportQuery,
  RevenueReportResponse,
} from '../types/memberRevenueReport';
import {
  formatDateVn,
  formatInteger,
  formatPercent,
  formatVndExact,
  getMonthStartIso,
  getReportErrorMessage,
  getVietnamTodayIso,
  getYearStartIso,
  shiftIsoDate,
} from './reportFormatters';

export interface RevenueQueryState {
  query: RevenueReportQuery;
  loading: boolean;
  hasInvalidRange: boolean;
}

interface RevenueReportSectionProps {
  packages?: ReportPackageOption[];
  sports?: ReportSportOption[];
  refreshKey?: number;
  showExportActions?: boolean;
  onReportLoaded?: (report: RevenueReportResponse, query: RevenueReportQuery) => void;
  onQueryStateChange?: (state: RevenueQueryState) => void;
}

type DatePresetKey = '7d' | '30d' | '90d' | 'month' | 'year' | 'custom';

const DONUT_COLORS = ['#059669', '#10b981', '#334155', '#64748b', '#94a3b8'];
const CIRCUMFERENCE = 2 * Math.PI * 55;

export function RevenueReportSection({
  packages,
  sports,
  refreshKey = 0,
  showExportActions = true,
  onReportLoaded,
  onQueryStateChange,
}: RevenueReportSectionProps = {}) {
  const todayIso = useMemo(() => getVietnamTodayIso(), []);

  const [preset, setPreset] = useState<DatePresetKey>('30d');
  const [fromDate, setFromDate] = useState(() => shiftIsoDate(todayIso, -29));
  const [toDate, setToDate] = useState(() => todayIso);
  const [groupBy, setGroupBy] = useState<ReportGroupBy>('day');
  const [paymentMethod, setPaymentMethod] = useState('');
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

  const [report, setReport] = useState<RevenueReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hoveredPeriodKey, setHoveredPeriodKey] = useState<string | null>(null);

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

  const activeQuery = useMemo<RevenueReportQuery>(
    () => ({
      from: fromDate,
      to: toDate,
      groupBy,
      paymentMethod: paymentMethod || undefined,
      packageId: packageId || undefined,
      sportId: sportId || undefined,
    }),
    [fromDate, groupBy, packageId, paymentMethod, sportId, toDate],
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
      const data = await memberRevenueReportApi.getRevenueReport(activeQuery, controller.signal);
      if (controller.signal.aborted || requestId !== requestIdRef.current) {
        return;
      }
      setReport(data);
      setHoveredPeriodKey(null);
      onReportLoadedRef.current?.(data, activeQuery);
    } catch (error) {
      if (controller.signal.aborted || requestId !== requestIdRef.current) {
        return;
      }
      setReport(null);
      setErrorMsg(getReportErrorMessage(error, 'Không thể tải báo cáo doanh thu.'));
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
      const fileName = await memberRevenueReportApi.downloadRevenueReport(activeQuery, format);
      setExportFeedback({
        variant: 'success',
        message: `Đã xuất báo cáo doanh thu (${fileName}).`,
      });
    } catch (error) {
      setExportFeedback({
        variant: 'error',
        message: getReportErrorMessage(error, 'Không thể xuất file báo cáo doanh thu.'),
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

  const timeline = report?.timeline ?? [];
  const maxRevenue = useMemo(
    () => Math.max(1, ...timeline.map((m) => m.revenue)),
    [timeline],
  );
  const totalRevenue = report?.summary.totalRevenue ?? 0;

  // Highlight hovered bar, or default to the latest bar with revenue (matching Sport_Center-main callout style)
  const activeCalloutKey = useMemo(() => {
    if (hoveredPeriodKey) return hoveredPeriodKey;
    for (let i = timeline.length - 1; i >= 0; i -= 1) {
      if (timeline[i].revenue > 0) return timeline[i].periodKey;
    }
    return timeline[timeline.length - 1]?.periodKey ?? null;
  }, [hoveredPeriodKey, timeline]);

  const methods = report?.byPaymentMethod ?? [];
  const methodTotal = useMemo(
    () => methods.reduce((sum, m) => sum + m.revenue, 0),
    [methods],
  );

  const donutSegments = useMemo(() => {
    let offset = 0;
    return methods.map((m, index) => {
      const share = methodTotal === 0 ? 0 : m.revenue / methodTotal;
      const length = share * CIRCUMFERENCE;
      const segment = {
        ...m,
        length,
        offset,
        color: DONUT_COLORS[index % DONUT_COLORS.length],
      };
      offset += length;
      return segment;
    });
  }, [methodTotal, methods]);

  const packagesList = report?.byPackage ?? [];
  const sportsList = report?.bySport ?? [];

  return (
    <div className="flex flex-col gap-5">
      {/* Compact Filter Strip */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#475569]">
            <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-600" />
            <span>Bộ lọc báo cáo doanh thu</span>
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
            <span className="text-[11px] font-semibold text-[#64748b]">Phương thức</span>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-xs font-medium text-[#0f172a] focus:border-emerald-600 focus:bg-white focus:outline-none"
            >
              <option value="">Tất cả phương thức</option>
              <option value="cash">Tiền mặt</option>
              <option value="bank_transfer">Chuyển khoản</option>
              <option value="vnpay">VNPay</option>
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
          Đang tổng hợp số liệu doanh thu...
        </div>
      ) : !report ? (
        <div className="rounded-xl border border-dashed border-[#cbd5e1] bg-white p-12 text-center text-sm text-[#64748b]">
          Chưa có dữ liệu báo cáo doanh thu.
        </div>
      ) : (
        <>
          {/* Row 1 — Matches Sport_Center-main ReportsTabRevenue.tsx (Bar Chart + SVG Donut) */}
          <div className="flex flex-col gap-5 xl:flex-row">
            {/* Bar chart card */}
            <div className="flex min-w-0 flex-1 flex-col gap-5 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-base font-extrabold text-[#0f172a]">
                    Biểu đồ doanh thu ({formatDateVn(report.fromDate)} – {formatDateVn(report.toDate)})
                  </p>
                  <p className="mt-1 text-[12px] text-[#64748b]">
                    Tổng thực thu: <strong className="text-[#0f172a]">{formatVndExact(totalRevenue)}</strong> ·{' '}
                    {formatInteger(report.summary.completedInvoiceCount)} hóa đơn (TB:{' '}
                    {formatVndExact(report.summary.averageInvoiceValue)}/HĐ)
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-2 shrink-0 rounded-full bg-emerald-600" />
                  <span className="text-[12px] text-[#64748b]">Doanh thu gói dịch vụ</span>
                </div>
              </div>

              {timeline.length === 0 || totalRevenue === 0 ? (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-[#e2e8f0] text-sm text-[#64748b]">
                  Chưa có giao dịch nào được thanh toán trong kỳ này.
                </div>
              ) : (
                <div className="overflow-x-auto pt-8 pb-1">
                  <div className="flex min-w-[460px] flex-col gap-2">
                    <div className="flex h-44 items-end gap-2 px-2">
                      {timeline.map((pt) => {
                        const heightPct =
                          pt.revenue > 0 ? Math.max(Math.round((pt.revenue / maxRevenue) * 100), 5) : 0;
                        const showCallout = activeCalloutKey === pt.periodKey && pt.revenue > 0;
                        return (
                          <button
                            key={pt.periodKey}
                            type="button"
                            onMouseEnter={() => setHoveredPeriodKey(pt.periodKey)}
                            onMouseLeave={() => setHoveredPeriodKey(null)}
                            onFocus={() => setHoveredPeriodKey(pt.periodKey)}
                            className="relative flex h-full min-w-[14px] flex-1 cursor-pointer flex-col items-center justify-end focus:outline-none"
                            title={`${pt.label}: ${formatVndExact(pt.revenue)} (${pt.invoiceCount} hóa đơn)`}
                          >
                            {showCallout ? (
                              <div className="pointer-events-none absolute -top-8 left-1/2 z-10 flex -translate-x-1/2 items-center rounded bg-[#0f172a] px-2 py-1 shadow-sm">
                                <span className="whitespace-nowrap text-[10px] font-semibold text-white">
                                  {formatVndExact(pt.revenue)}
                                </span>
                              </div>
                            ) : null}
                            <div
                              className={`w-full rounded-t-md transition-colors ${
                                pt.revenue === 0
                                  ? 'h-0.5 bg-[#e2e8f0]'
                                  : showCallout
                                    ? 'bg-emerald-500'
                                    : 'bg-emerald-600 hover:bg-emerald-500'
                              }`}
                              style={pt.revenue > 0 ? { height: `${heightPct}%` } : undefined}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between gap-1 px-2">
                      {timeline.map((pt) => (
                        <span
                          key={pt.periodKey}
                          className="flex-1 truncate text-center text-[10px] text-[#94a3b8]"
                        >
                          {timeline.length <= 14 ? pt.label : pt.label.slice(0, 5)}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Subtle bottom summary row (Pending / Discount / Paying members) */}
              <div className="grid gap-3 border-t border-[#f1f5f9] pt-4 text-xs sm:grid-cols-3">
                <div className="rounded-lg bg-[#f8fafc] px-3.5 py-2.5">
                  <p className="text-[11px] text-[#64748b]">Hội viên thanh toán</p>
                  <p className="mt-0.5 font-extrabold text-[#0f172a]">
                    {formatInteger(report.summary.distinctPayingMembers)} hội viên
                  </p>
                </div>
                <div className="rounded-lg bg-[#f8fafc] px-3.5 py-2.5">
                  <p className="text-[11px] text-[#64748b]">Chờ thanh toán</p>
                  <p className="mt-0.5 font-extrabold text-[#0f172a]">
                    {formatVndExact(report.summary.pendingRevenue)} ({report.summary.pendingInvoiceCount} HĐ)
                  </p>
                </div>
                <div className="rounded-lg bg-[#f8fafc] px-3.5 py-2.5">
                  <p className="text-[11px] text-[#64748b]">Tổng ưu đãi / chiết khấu</p>
                  <p className="mt-0.5 font-extrabold text-[#0f172a]">
                    {formatVndExact(report.summary.totalDiscountGiven)}
                  </p>
                </div>
              </div>
            </div>

            {/* Right 380px Donut Card — Exact Sport_Center-main ReportsTabRevenue style */}
            <div className="flex shrink-0 flex-col gap-5 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-[0_8px_12px_rgba(24,33,58,0.06)] xl:w-[380px]">
              <p className="text-base font-extrabold text-[#0f172a]">Phân bổ nguồn doanh thu</p>

              {methods.length === 0 ? (
                <div className="rounded-lg bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
                  Chưa có doanh thu theo hình thức thanh toán.
                </div>
              ) : (
                <>
                  <div className="flex h-40 items-center justify-center">
                    <div className="relative size-[140px]">
                      <div className="absolute inset-0">
                        <svg viewBox="0 0 140 140" className="size-full">
                          <circle
                            cx="70"
                            cy="70"
                            r="55"
                            fill="none"
                            stroke="#e2e8f0"
                            strokeWidth="18"
                          />
                          {donutSegments.map((segment) => (
                            <circle
                              key={segment.paymentMethod}
                              cx="70"
                              cy="70"
                              r="55"
                              fill="none"
                              stroke={segment.color}
                              strokeWidth="18"
                              strokeDasharray={`${segment.length} ${CIRCUMFERENCE - segment.length}`}
                              strokeDashoffset={-segment.offset}
                              transform="rotate(-90 70 70)"
                            />
                          ))}
                        </svg>
                      </div>
                      <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
                        <span className="text-[11px] text-[#64748b]">Doanh thu</span>
                        <span className="text-[13px] font-extrabold text-[#0f172a]">
                          {formatVndExact(methodTotal)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    {donutSegments.map((segment) => (
                      <div
                        key={segment.paymentMethod}
                        className="flex items-center justify-between gap-2"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <div
                            className="size-2 shrink-0 rounded-full"
                            style={{ background: segment.color }}
                          />
                          <span className="truncate text-[12px] text-[#0f172a]">
                            {segment.displayName} ({segment.invoiceCount} HĐ)
                          </span>
                        </div>
                        <span className="text-[12px] font-bold text-[#0f172a]">
                          {formatPercent(segment.sharePercent)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* Quick top 5 packages summary inside Donut card (just like ReportsTabRevenue.tsx!) */}
              <div className="flex flex-col gap-2 border-t border-[#e2e8f0] pt-4">
                <p className="text-sm font-extrabold text-[#0f172a]">Doanh thu theo gói tập</p>
                {packagesList.length === 0 ? (
                  <span className="text-[12px] text-[#64748b]">Chưa có dữ liệu gói tập.</span>
                ) : (
                  packagesList.slice(0, 5).map((p) => (
                    <div
                      key={p.packageId ?? p.packageName}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-[12px] text-[#0f172a]">{p.packageName}</span>
                      <span className="whitespace-nowrap text-[12px] font-bold text-[#0f172a]">
                        {formatVndExact(p.revenue)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Row 2 — Matches Sport_Center-main ReportsTabRevenueSub.tsx (Top Packages Table + Sport Allocation) */}
          <div className="flex flex-col gap-5 xl:flex-row">
            {/* Top packages table */}
            <div className="flex min-w-0 flex-1 flex-col rounded-xl border border-[#e2e8f0] bg-white shadow-[0_8px_12px_rgba(24,33,58,0.06)]">
              <div className="border-b border-[#e2e8f0] px-6 py-5">
                <p className="text-base font-extrabold text-[#0f172a]">
                  Top gói dịch vụ bán chạy nhất
                </p>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[520px]">
                  <div className="flex gap-3 bg-[#f1f5f9] px-6 py-3 text-[12px] font-bold text-[#475569]">
                    <span className="w-8">#</span>
                    <span className="flex-1">TÊN GÓI DỊCH VỤ</span>
                    <span className="w-24 text-right">SỐ LƯỢNG</span>
                    <span className="w-24 text-right">TỶ TRỌNG</span>
                    <span className="w-36 text-right">DOANH THU</span>
                  </div>
                  {packagesList.length === 0 ? (
                    <div className="p-6 text-center text-sm text-slate-400">
                      Chưa có dữ liệu gói dịch vụ.
                    </div>
                  ) : (
                    packagesList.map((pkg, index) => (
                      <div
                        key={pkg.packageId ?? pkg.packageName}
                        className="flex items-center gap-3 border-b border-[#e2e8f0] px-6 py-3.5 transition-colors last:border-b-0 hover:bg-slate-50"
                      >
                        <span className="w-8 text-[13px] font-semibold text-[#64748b]">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#0f172a]">
                            {pkg.packageName}
                          </p>
                          <p className="text-[11px] text-[#64748b]">
                            {formatInteger(pkg.invoiceCount)} hóa đơn
                          </p>
                        </div>
                        <span className="w-24 text-right text-sm text-[#0f172a]">
                          {formatInteger(pkg.subscriptionCount)} gói
                        </span>
                        <span className="w-24 text-right text-xs font-bold text-emerald-700">
                          {formatPercent(pkg.sharePercent)}
                        </span>
                        <span className="w-36 text-right text-sm font-semibold text-[#0f172a]">
                          {formatVndExact(pkg.revenue)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Right 380px Sport Allocation Card */}
            <div className="flex shrink-0 flex-col gap-4 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-[0_8px_12px_rgba(24,33,58,0.06)] xl:w-[380px]">
              <div>
                <p className="text-base font-extrabold text-[#0f172a]">Doanh thu theo bộ môn</p>
                <p className="mt-1 text-[11px] text-[#64748b]">
                  Gói đa môn được phân bổ đều để không cộng trùng tổng doanh thu.
                </p>
              </div>

              {sportsList.length === 0 ? (
                <p className="text-sm text-slate-400">Chưa có dữ liệu doanh thu theo bộ môn.</p>
              ) : (
                <div className="flex flex-col gap-3.5">
                  {sportsList.map((sp, idx) => (
                    <div key={sp.sportId ?? 'unattributed'} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ background: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                          />
                          <span className="truncate font-semibold text-[#0f172a]">
                            {sp.sportName}
                          </span>
                        </div>
                        <span className="shrink-0 font-bold text-[#0f172a]">
                          {formatVndExact(sp.allocatedRevenue)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#f1f5f9]">
                        <div
                          style={{
                            width: `${Math.min(100, sp.sharePercent)}%`,
                            background: DONUT_COLORS[idx % DONUT_COLORS.length],
                          }}
                          className="h-full rounded-full transition-all"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#64748b]">
                        <span>{formatInteger(sp.invoiceCount)} hóa đơn liên quan</span>
                        <span className="font-semibold text-emerald-700">
                          {formatPercent(sp.sharePercent)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
