import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Calculator,
  Download,
  FileText,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  SectionCard,
  SkeletonCard,
} from '@/components/ui';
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

const SMARTGYM_CHART_COLORS = ['#84cc16', '#0ea5e9', '#f97316', '#8b5cf6', '#a3e635'];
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
  const labelStride = timeline.length <= 10 ? 1 : Math.ceil(timeline.length / 8);
  const maxRevenue = useMemo(() => Math.max(1, ...timeline.map((m) => m.revenue)), [timeline]);
  const totalRevenue = report?.summary.totalRevenue ?? 0;

  const activeCalloutKey = useMemo(() => {
    if (hoveredPeriodKey) return hoveredPeriodKey;
    for (let i = timeline.length - 1; i >= 0; i -= 1) {
      if (timeline[i].revenue > 0) return timeline[i].periodKey;
    }
    return timeline[timeline.length - 1]?.periodKey ?? null;
  }, [hoveredPeriodKey, timeline]);

  const methods = report?.byPaymentMethod ?? [];
  const methodTotal = useMemo(() => methods.reduce((sum, m) => sum + m.revenue, 0), [methods]);

  const donutSegments = useMemo(() => {
    let offset = 0;
    return methods.map((m, index) => {
      const share = methodTotal === 0 ? 0 : m.revenue / methodTotal;
      const length = share * CIRCUMFERENCE;
      const segment = {
        ...m,
        length,
        offset,
        color: SMARTGYM_CHART_COLORS[index % SMARTGYM_CHART_COLORS.length],
      };
      offset += length;
      return segment;
    });
  }, [methodTotal, methods]);

  const packagesList = report?.byPackage ?? [];
  const sportsList = report?.bySport ?? [];
  const billingCycles = report?.byBillingCycle ?? [];
  const planChanges = report?.planChanges;
  const grossRevenue = (report?.summary.totalRevenue ?? 0) + (report?.summary.totalDiscountGiven ?? 0);

  return (
    <div className="space-y-5">
      {/* Compact Filter Strip */}
      <SectionCard>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--scms-text)]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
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
                  className={`rounded-[var(--scms-radius-btn)] px-3 py-1.5 text-xs font-semibold transition-colors ${
                    preset === key
                      ? 'bg-[var(--scms-accent)] text-[var(--scms-accent-ink)] shadow-xs'
                      : 'border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface-hover)] hover:text-[var(--scms-text)]'
                  }`}
                >
                  {label}
                </button>
              ))}

              {showExportActions ? (
                <div className="flex flex-wrap items-center gap-1.5 sm:ml-1.5 sm:border-l sm:border-[var(--scms-border)] sm:pl-2.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={exportingFormat === 'pdf'}
                    disabled={exportingFormat !== null || loading}
                    onClick={() => void handleExport('pdf')}
                    leftIcon={<FileText className="h-3.5 w-3.5 text-[var(--scms-danger-text)]" />}
                  >
                    Xuất PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={exportingFormat === 'xlsx'}
                    disabled={exportingFormat !== null || loading}
                    onClick={() => void handleExport('xlsx')}
                    leftIcon={<Download className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />}
                  >
                    Xuất Excel
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={loading}
                    onClick={() => setLocalRefreshTick((t) => t + 1)}
                    leftIcon={
                      <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                    }
                  >
                    Làm mới
                  </Button>
                </div>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 border-t border-[var(--scms-border)] pt-4 sm:grid-cols-2 lg:grid-cols-6">
            <label className="space-y-1.5">
              <span className="scms-label">Từ ngày</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setPreset('custom');
                  setFromDate(e.target.value);
                }}
                className="scms-input h-10"
              />
            </label>

            <label className="space-y-1.5">
              <span className="scms-label">Đến ngày</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setPreset('custom');
                  setToDate(e.target.value);
                }}
                className="scms-input h-10"
              />
            </label>

            <label className="space-y-1.5">
              <span className="scms-label">Nhóm theo</span>
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value as ReportGroupBy)}
                className="scms-select h-10 truncate"
              >
                <option value="day">Theo ngày</option>
                <option value="week">Theo tuần</option>
                <option value="month">Theo tháng</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="scms-label">Phương thức</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="scms-select h-10 truncate"
              >
                <option value="">Tất cả</option>
                <option value="cash">Tiền mặt</option>
                <option value="bank_transfer">Chuyển khoản</option>
                <option value="vnpay">VNPay</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="scms-label">Gói tập</span>
              <select
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="scms-select h-10 truncate"
              >
                <option value="">Tất cả gói</option>
                {resolvedPackages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name}
                    {!pkg.isActive ? ' (Ngừng bán)' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="scms-label">Bộ môn</span>
              <select
                value={sportId}
                onChange={(e) => setSportId(e.target.value)}
                className="scms-select h-10 truncate"
              >
                <option value="">Tất cả môn</option>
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
      </SectionCard>

      {showExportActions && exportFeedback ? (
        <AlertBanner variant={exportFeedback.variant} message={exportFeedback.message} />
      ) : null}
      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}

      {loading ? (
        <div className="grid gap-5 xl:grid-cols-3">
          <SkeletonCard lines={5} className="xl:col-span-2" />
          <SkeletonCard lines={5} />
        </div>
      ) : !report ? (
        <EmptyState
          icon={BarChart3}
          title="Chưa có dữ liệu báo cáo doanh thu"
          description="Thử thay đổi khoảng thời gian hoặc bộ lọc để tổng hợp lại số liệu doanh thu."
        />
      ) : (
        <>
          {/* Row 1 — Bar Chart + Payment Method Donut */}
          <div className="flex flex-col gap-5 xl:flex-row">
            <SectionCard
              className="min-w-0 flex-1"
              title={`Biểu đồ doanh thu (${formatDateVn(report.fromDate)} – ${formatDateVn(report.toDate)})`}
              subtitle={`Tổng thực thu: ${formatVndExact(totalRevenue)} · ${formatInteger(report.summary.completedInvoiceCount)} hóa đơn (TB: ${formatVndExact(report.summary.averageInvoiceValue)}/HĐ)`}
              actions={
                <div className="flex items-center gap-1.5 text-xs text-[var(--scms-text-muted)]">
                  <span className="size-2 shrink-0 rounded-full bg-[#84cc16]" />
                  <span>Doanh thu gói dịch vụ</span>
                </div>
              }
            >
              {timeline.length === 0 || totalRevenue === 0 ? (
                <div className="flex h-48 items-center justify-center rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] text-sm text-[var(--scms-text-muted)]">
                  Chưa có giao dịch nào được thanh toán trong kỳ này.
                </div>
              ) : (
                <div className="overflow-x-auto px-2 pt-9 pb-1">
                  <div className="flex min-w-[360px] flex-col gap-2">
                    <div className="flex h-44 items-end gap-1 border-b border-[var(--scms-border)] px-1 pb-1">
                      {timeline.map((pt, index) => {
                        const heightPct =
                          pt.revenue > 0
                            ? Math.max(Math.round((pt.revenue / maxRevenue) * 100), 6)
                            : 0;
                        const isHovered = hoveredPeriodKey === pt.periodKey;
                        const showCallout =
                          isHovered || (activeCalloutKey === pt.periodKey && pt.revenue > 0);
                        const calloutPositionClass =
                          timeline.length === 1
                            ? 'left-1/2 -translate-x-1/2'
                            : index === 0 || (timeline.length > 4 && index === 1)
                              ? 'left-0'
                              : index === timeline.length - 1 ||
                                  (timeline.length > 4 && index === timeline.length - 2)
                                ? 'right-0'
                                : 'left-1/2 -translate-x-1/2';

                        return (
                          <button
                            key={pt.periodKey}
                            type="button"
                            onMouseEnter={() => setHoveredPeriodKey(pt.periodKey)}
                            onMouseLeave={() => setHoveredPeriodKey(null)}
                            onFocus={() => setHoveredPeriodKey(pt.periodKey)}
                            onBlur={() => setHoveredPeriodKey(null)}
                            className="relative flex h-full min-w-[8px] flex-1 flex-col items-center justify-end focus:outline-none"
                            title={`${pt.label}: ${formatVndExact(pt.revenue)} (${pt.invoiceCount} hóa đơn)`}
                          >
                            {showCallout ? (
                              <div
                                className={`pointer-events-none absolute -top-8 z-10 flex items-center rounded-md bg-[var(--scms-accent)] px-2 py-0.5 shadow-sm ${calloutPositionClass}`}
                              >
                                <span className="whitespace-nowrap text-[10px] font-extrabold text-[var(--scms-accent-ink)] tabular-nums">
                                  {isHovered
                                    ? `${pt.label} · ${formatVndExact(pt.revenue)}`
                                    : formatVndExact(pt.revenue)}
                                </span>
                              </div>
                            ) : null}
                            <div
                              className={`w-full rounded-t-md transition-colors ${
                                pt.revenue === 0
                                  ? isHovered
                                    ? 'h-1 bg-[var(--scms-accent)]'
                                    : 'h-0.5 bg-[var(--scms-border)]'
                                  : showCallout
                                    ? 'bg-[#a3e635] ring-1 ring-[#84cc16]'
                                    : 'bg-[#84cc16]/85 hover:bg-[#a3e635]'
                              }`}
                              style={pt.revenue > 0 ? { height: `${heightPct}%` } : undefined}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-start gap-1 px-1">
                      {timeline.map((pt, index) => {
                        const isFirst = index === 0;
                        const isLast = index === timeline.length - 1;
                        const minEndGap = Math.ceil(labelStride / 2);
                        const showLabel =
                          isFirst ||
                          isLast ||
                          (index % labelStride === 0 && timeline.length - 1 - index >= minEndGap);
                        const tickLabel =
                          report.groupBy === 'day' && timeline.length > 10
                            ? pt.label.slice(0, 5)
                            : pt.label;
                        const alignClass =
                          timeline.length === 1
                            ? 'left-1/2 -translate-x-1/2 text-center'
                            : isFirst
                              ? 'left-0 text-left'
                              : isLast
                                ? 'right-0 text-right'
                                : 'left-1/2 -translate-x-1/2 text-center';

                        return (
                          <div key={pt.periodKey} className="relative h-4 min-w-[8px] flex-1">
                            {showLabel ? (
                              <span
                                className={`absolute top-0 whitespace-nowrap text-[10px] leading-4 text-[var(--scms-text-muted)] tabular-nums ${alignClass}`}
                              >
                                {tickLabel}
                              </span>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Bottom Summary Strip */}
              <div className="mt-5 grid gap-3 border-t border-[var(--scms-border)] pt-4 text-xs sm:grid-cols-3">
                <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3.5 py-3">
                  <p className="text-[11px] text-[var(--scms-text-muted)]">Hội viên thanh toán</p>
                  <p className="mt-0.5 text-sm font-extrabold text-[var(--scms-text)] tabular-nums">
                    {formatInteger(report.summary.distinctPayingMembers)} hội viên
                  </p>
                </div>
                <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3.5 py-3">
                  <p className="text-[11px] text-[var(--scms-text-muted)]">Chờ thanh toán</p>
                  <p className="mt-0.5 text-sm font-extrabold text-[var(--scms-warn-text)] tabular-nums">
                    {formatVndExact(report.summary.pendingRevenue)} (
                    {report.summary.pendingInvoiceCount} HĐ)
                  </p>
                </div>
                <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3.5 py-3">
                  <p className="text-[11px] text-[var(--scms-text-muted)]">
                    Tổng ưu đãi / chiết khấu
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-[var(--scms-accent-text)] tabular-nums">
                    {formatVndExact(report.summary.totalDiscountGiven)}
                  </p>
                </div>
              </div>
            </SectionCard>

            {/* Right Donut Card */}
            <SectionCard
              className="shrink-0 xl:w-[380px]"
              title="Phân bổ nguồn doanh thu"
              subtitle="Cơ cấu theo phương thức thanh toán"
            >
              <div className="flex flex-col gap-5">
                {methods.length === 0 ? (
                  <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-6 text-center text-xs text-[var(--scms-text-muted)]">
                    Chưa có doanh thu theo hình thức thanh toán.
                  </div>
                ) : (
                  <>
                    <div className="flex h-40 items-center justify-center">
                      <div className="relative size-[144px]">
                        <div className="absolute inset-0">
                          <svg
                            viewBox="0 0 140 140"
                            className="size-full"
                            role="img"
                            aria-label={`Biểu đồ phân bổ doanh thu ${formatVndExact(methodTotal)}`}
                          >
                            <circle
                              cx="70"
                              cy="70"
                              r="55"
                              fill="none"
                              stroke="var(--scms-border)"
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
                          <span className="text-[11px] text-[var(--scms-text-muted)]">
                            Doanh thu
                          </span>
                          <span className="text-[13px] font-extrabold text-[var(--scms-text)] tabular-nums">
                            {formatVndExact(methodTotal)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      {donutSegments.map((segment) => (
                        <div
                          key={segment.paymentMethod}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <div
                              className="size-2.5 shrink-0 rounded-full"
                              style={{ background: segment.color }}
                            />
                            <span className="truncate text-[var(--scms-text-secondary)]">
                              {segment.displayName} ({segment.invoiceCount} HĐ)
                            </span>
                          </div>
                          <span className="font-bold text-[var(--scms-text)] tabular-nums">
                            {formatPercent(segment.sharePercent)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* Quick Top 5 Packages */}
                <div className="flex flex-col gap-2 border-t border-[var(--scms-border)] pt-4">
                  <p className="text-xs font-bold tracking-wider text-[var(--scms-text-muted)] uppercase">
                    Doanh thu theo gói tập (Top 5)
                  </p>
                  {packagesList.length === 0 ? (
                    <span className="text-xs text-[var(--scms-text-muted)]">
                      Chưa có dữ liệu gói tập.
                    </span>
                  ) : (
                    packagesList.slice(0, 5).map((p) => (
                      <div
                        key={p.packageId ?? p.packageName}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="truncate text-[var(--scms-text-secondary)]">
                          {p.packageName}
                        </span>
                        <span className="whitespace-nowrap font-bold text-[var(--scms-accent-text)] tabular-nums">
                          {formatVndExact(p.revenue)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </SectionCard>
          </div>

          {/* Row 2 — Top Packages Table + Sport Allocation */}
          <div className="flex flex-col gap-5 xl:flex-row">
            <SectionCard
              className="min-w-0 flex-1"
              title="Top gói dịch vụ bán chạy nhất"
              subtitle="Xếp hạng theo tổng doanh thu thực thu trong kỳ"
              noPadding
            >
              {packagesList.length === 0 ? (
                <div className="p-8 text-center text-sm text-[var(--scms-text-muted)]">
                  Chưa có dữ liệu gói dịch vụ.
                </div>
              ) : (
                <div className="scms-table-wrap rounded-none border-x-0 border-t-0">
                  <table className="scms-table min-w-[520px]">
                    <thead>
                      <tr>
                        <th className="scms-th w-12">#</th>
                        <th className="scms-th">Tên gói dịch vụ</th>
                        <th className="scms-th text-right">Số lượng</th>
                        <th className="scms-th text-right">Tỷ trọng</th>
                        <th className="scms-th text-right">Doanh thu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {packagesList.map((pkg, index) => (
                        <tr key={pkg.packageId ?? pkg.packageName} className="scms-tr">
                          <td className="scms-td font-mono text-xs text-[var(--scms-text-muted)]">
                            {index + 1}
                          </td>
                          <td className="scms-td">
                            <p className="truncate font-semibold text-[var(--scms-text)]">
                              {pkg.packageName}
                            </p>
                            <p className="text-xs text-[var(--scms-text-muted)] tabular-nums">
                              {formatInteger(pkg.invoiceCount)} hóa đơn
                            </p>
                          </td>
                          <td className="scms-td text-right text-[var(--scms-text-secondary)] tabular-nums">
                            {formatInteger(pkg.subscriptionCount)} gói
                          </td>
                          <td className="scms-td text-right text-xs font-bold text-[var(--scms-accent-text)] tabular-nums">
                            {formatPercent(pkg.sharePercent)}
                          </td>
                          <td className="scms-td text-right font-bold text-[var(--scms-text)] tabular-nums">
                            {formatVndExact(pkg.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>

            {/* Right Sport Allocation Card */}
            <SectionCard
              className="shrink-0 xl:w-[380px]"
              title="Doanh thu theo bộ môn"
              subtitle="Gói đa môn được phân bổ đều để không cộng trùng tổng doanh thu."
            >
              {sportsList.length === 0 ? (
                <p className="text-sm text-[var(--scms-text-muted)]">
                  Chưa có dữ liệu doanh thu theo bộ môn.
                </p>
              ) : (
                <div className="flex flex-col gap-4">
                  {sportsList.map((sp, idx) => (
                    <div key={sp.sportId ?? 'unattributed'} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{
                              background: SMARTGYM_CHART_COLORS[idx % SMARTGYM_CHART_COLORS.length],
                            }}
                          />
                          <span className="truncate font-semibold text-[var(--scms-text)]">
                            {sp.sportName}
                          </span>
                        </div>
                        <span className="shrink-0 font-bold text-[var(--scms-text)] tabular-nums">
                          {formatVndExact(sp.allocatedRevenue)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--scms-surface-alt)]">
                        <div
                          style={{
                            width: `${Math.min(100, sp.sharePercent)}%`,
                            background: SMARTGYM_CHART_COLORS[idx % SMARTGYM_CHART_COLORS.length],
                          }}
                          className="h-full rounded-full transition-all"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--scms-text-muted)]">
                        <span className="tabular-nums">
                          {formatInteger(sp.invoiceCount)} hóa đơn liên quan
                        </span>
                        <span className="font-semibold text-[var(--scms-accent-text)] tabular-nums">
                          {formatPercent(sp.sharePercent)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>

          {/* Row 3 — Billing Cycle Breakdown (Monthly / Multi-Month / Yearly) + Plan Changes (Upgrade & Renewal) */}
          <div className="grid gap-5 xl:grid-cols-3">
            <SectionCard
              className="xl:col-span-2"
              title="Phân bổ Gói Tháng / Nhiều tháng / Gói Năm"
              subtitle="Cơ cấu lượt đăng ký và doanh thu thực thu theo chu kỳ thanh toán trong kỳ"
            >
              {billingCycles.length === 0 ? (
                <p className="text-sm text-[var(--scms-text-muted)]">
                  Chưa có dữ liệu phân bổ chu kỳ gói tập trong kỳ này.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  {billingCycles.map((cycle, idx) => (
                    <div
                      key={cycle.cycleKey}
                      className="flex flex-col justify-between gap-2.5 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--scms-text)]">
                          {cycle.cycleKey === 'monthly_multi'
                            ? 'Gói nhiều tháng (2–6 tháng)'
                            : cycle.displayName}
                        </span>
                        <span className="text-xs font-extrabold text-[var(--scms-accent-text)] tabular-nums">
                          {formatPercent(cycle.sharePercent)}
                        </span>
                      </div>
                      <p className="font-display text-xl font-extrabold text-[var(--scms-text)] tabular-nums">
                        {formatVndExact(cycle.revenue)}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--scms-border)]">
                        <div
                          style={{
                            width: `${Math.min(100, cycle.sharePercent)}%`,
                            background: SMARTGYM_CHART_COLORS[idx % SMARTGYM_CHART_COLORS.length],
                          }}
                          className="h-full rounded-full transition-all"
                        />
                      </div>
                      <p className="text-[11px] text-[var(--scms-text-muted)] tabular-nums">
                        {formatInteger(cycle.subscriptionCount)} gói ·{' '}
                        {formatInteger(cycle.distinctMembers)} hội viên
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="Thống kê Nâng cấp & Gia hạn"
              subtitle="Phân loại giao dịch hoàn tất theo loại chuyển đổi gói"
              actions={<ArrowUpRight className="h-4 w-4 text-[var(--scms-accent-text)]" />}
            >
              {!planChanges ? (
                <p className="text-sm text-[var(--scms-text-muted)]">
                  Chưa có dữ liệu chuyển đổi gói tập.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3">
                      <p className="text-[11px] text-[var(--scms-text-muted)]">Gói mới</p>
                      <p className="mt-1 font-display text-xl font-extrabold text-[var(--scms-text)] tabular-nums">
                        {formatInteger(planChanges.newSubscriptionsCount)}
                      </p>
                    </div>
                    <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3">
                      <p className="text-[11px] text-[var(--scms-text-muted)]">Gia hạn</p>
                      <p className="mt-1 font-display text-xl font-extrabold text-[var(--scms-info-text)] tabular-nums">
                        {formatInteger(planChanges.renewalsCount)}
                      </p>
                    </div>
                    <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] p-3">
                      <p className="text-[11px] font-semibold text-[var(--scms-accent-text)]">
                        Nâng cấp
                      </p>
                      <p className="mt-1 font-display text-xl font-extrabold text-[var(--scms-text)] tabular-nums">
                        {formatInteger(planChanges.upgradesCount)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[var(--scms-accent-text)]">
                      Doanh thu từ nâng cấp gói
                    </span>
                    <span className="font-extrabold text-[var(--scms-text)] tabular-nums">
                      {formatVndExact(planChanges.upgradeRevenue)}
                    </span>
                  </div>
                </div>
              )}
            </SectionCard>
          </div>

          {/* Row 4 — Accounting & Cash-Flow Model Info Card */}
          <SectionCard>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-accent-text)]">
                <Calculator className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <h3 className="text-sm font-bold text-[var(--scms-text)]">
                  Mô hình Kế toán &amp; Dòng tiền
                </h3>
                <p className="text-xs leading-relaxed text-[var(--scms-text-secondary)]">
                  Công thức ghi nhận thực thu trong kỳ:{' '}
                  <strong className="text-[var(--scms-text)]">
                    Doanh thu gộp ({formatVndExact(grossRevenue)}) − Giảm giá &amp; ưu đãi (
                    {formatVndExact(report.summary.totalDiscountGiven)}) = Doanh thu thuần / Dòng
                    tiền thực thu ({formatVndExact(report.summary.totalRevenue)})
                  </strong>
                  . Số liệu chỉ tính trên các hóa đơn đã xác nhận thanh toán thành công.
                </p>
                <p className="text-[11px] leading-relaxed text-[var(--scms-text-muted)]">
                  Lưu ý: Báo cáo hiện tại phản ánh <strong>Doanh thu thuần &amp; Dòng tiền thực thu</strong>.
                  Chỉ tiêu <strong>Lợi nhuận ròng</strong> cần tích hợp thêm phân hệ hạch toán chi phí vận
                  hành (lương HLV, mặt bằng, điện nước, khấu hao thiết bị — giai đoạn mở rộng tiếp theo).
                </p>
              </div>
            </div>
          </SectionCard>
        </>
      )}
    </div>
  );
}
