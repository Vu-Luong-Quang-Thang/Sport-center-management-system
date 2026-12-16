import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  RefreshCw,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  SectionCard,
  SkeletonCard,
  StatusBadge,
} from '@/components/ui';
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
  formatVndExact,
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

const SMARTGYM_DONUT_COLORS = ['#84cc16', '#0ea5e9', '#f97316', '#8b5cf6', '#a3e635', '#64748b'];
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
        color: SMARTGYM_DONUT_COLORS[index % SMARTGYM_DONUT_COLORS.length],
      };
      offset += length;
      return segment;
    });
  }, [packageBreakdown, packageTotal]);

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
    <div className="space-y-5">
      {/* Compact Filter Strip */}
      <SectionCard>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--scms-text)]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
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
                className="scms-input"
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
                className="scms-input"
              />
            </label>

            <label className="space-y-1.5">
              <span className="scms-label">Nhóm theo</span>
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value as ReportGroupBy)}
                className="scms-select"
              >
                <option value="day">Theo ngày</option>
                <option value="week">Theo tuần</option>
                <option value="month">Theo tháng</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="scms-label">Sắp hết hạn trong</span>
              <select
                value={expiringWithinDays}
                onChange={(e) => setExpiringWithinDays(Number(e.target.value))}
                className="scms-select"
              >
                <option value={7}>7 ngày tới</option>
                <option value={14}>14 ngày tới</option>
                <option value={30}>30 ngày tới</option>
                <option value={60}>60 ngày tới</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="scms-label">Gói tập</span>
              <select
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="scms-select"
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

            <label className="space-y-1.5">
              <span className="scms-label">Bộ môn</span>
              <select
                value={sportId}
                onChange={(e) => setSportId(e.target.value)}
                className="scms-select"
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
          icon={Users}
          title="Chưa có dữ liệu báo cáo hội viên"
          description="Thử thay đổi khoảng thời gian hoặc bộ lọc để tổng hợp lại số liệu hội viên."
        />
      ) : (
        <div className="flex flex-col gap-5 xl:flex-row">
          {/* Left Main Card: Retention Tiles + Status Breakdown + Paginated Expiring Table */}
          <SectionCard
            className="min-w-0 flex-1"
            title="Tỷ lệ gia hạn & tình trạng hội viên"
            subtitle={`Kỳ thống kê: ${formatDateVn(report.fromDate)} → ${formatDateVn(report.toDate)}`}
          >
            <div className="flex flex-col gap-6">
              {/* 3 Inset Stat Tiles */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="flex flex-col gap-1 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
                  <span className="text-xs text-[var(--scms-text-muted)]">
                    Tỷ lệ giữ chân / gia hạn
                  </span>
                  <span className="font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                    {formatPercent(report.summary.renewalRatePercent)}
                  </span>
                  <span className="text-xs text-[var(--scms-text-muted)]">
                    HV mua từ 2 gói trở lên
                  </span>
                </div>

                <div className="flex flex-col gap-1 rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] p-4">
                  <span className="text-xs font-semibold text-[var(--scms-accent-text)]">
                    Hội viên đang có gói
                  </span>
                  <span className="font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                    {formatInteger(report.summary.membersWithActiveSubscription)}
                  </span>
                  <span className="text-xs text-[var(--scms-accent-text)] tabular-nums">
                    {formatInteger(report.summary.activeSubscriptionsCount)} gói đang hiệu lực
                  </span>
                </div>

                <div className="flex flex-col gap-1 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
                  <span className="text-xs text-[var(--scms-text-muted)]">
                    Gói hết hạn / Chờ TT
                  </span>
                  <span className="font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                    {formatInteger(report.summary.expiredSubscriptionsCount)}
                  </span>
                  <span className="text-xs text-[var(--scms-text-muted)] tabular-nums">
                    Chờ TT: {formatInteger(report.summary.pendingSubscriptionsCount)} · Hủy:{' '}
                    {formatInteger(report.summary.cancelledSubscriptionsCount)}
                  </span>
                </div>
              </div>

              {/* Subscription Status Breakdown */}
              <div className="flex flex-col gap-3 border-t border-[var(--scms-border)] pt-5">
                <p className="text-xs font-bold tracking-wider text-[var(--scms-text-muted)] uppercase">
                  Phân bổ trạng thái gói tập
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {report.subscriptionStatusBreakdown.map((item) => (
                    <div
                      key={item.status}
                      className="flex flex-col gap-1.5 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3.5 py-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--scms-text)]">
                          {item.displayName}
                        </span>
                        <span className="font-bold text-[var(--scms-text-secondary)] tabular-nums">
                          {formatInteger(item.count)} ({formatPercent(item.sharePercent)})
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--scms-border)]">
                        <div
                          style={{ width: `${Math.min(100, item.sharePercent)}%` }}
                          className={`h-full rounded-full ${getSubscriptionStatusBarColor(item.status)}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Expiring Soon Members Table */}
              <div className="flex flex-col border-t border-[var(--scms-border)] pt-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[var(--scms-text)]">
                    Hội viên sắp hết hạn ({report.expiringWithinDays} ngày tới)
                  </p>
                  <StatusBadge
                    label={`${totalItems} gói`}
                    tone={totalItems > 0 ? 'amber' : 'lime'}
                    dot={false}
                  />
                </div>

                {paginatedExpiring.length === 0 ? (
                  <div className="rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] py-8 text-center text-sm text-[var(--scms-text-muted)]">
                    Không có hội viên nào sắp hết hạn trong {report.expiringWithinDays} ngày tới.
                  </div>
                ) : (
                  <div className="scms-table-wrap">
                    <table className="scms-table min-w-[520px]">
                      <thead>
                        <tr>
                          <th className="scms-th">Hội viên</th>
                          <th className="scms-th">Gói tập</th>
                          <th className="scms-th">Hết hạn</th>
                          <th className="scms-th text-right">Còn lại</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedExpiring.map((m) => (
                          <tr key={m.subscriptionId} className="scms-tr">
                            <td className="scms-td">
                              <p className="truncate font-semibold text-[var(--scms-text)]">
                                {m.memberName}
                              </p>
                              <p className="truncate font-mono text-[11px] text-[var(--scms-text-muted)]">
                                {[m.memberCode, m.phoneNumber ?? m.email]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </td>
                            <td className="scms-td text-[var(--scms-text-secondary)]">
                              {m.packageName}
                            </td>
                            <td className="scms-td text-xs text-[var(--scms-text-muted)] tabular-nums">
                              {formatDateVn(m.endDate)}
                            </td>
                            <td className="scms-td text-right">
                              <StatusBadge
                                label={
                                  m.daysRemaining === 0 ? 'Hôm nay' : `${m.daysRemaining} ngày`
                                }
                                tone={m.daysRemaining <= 2 ? 'rose' : 'amber'}
                                dot={false}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Pagination */}
                {totalItems > ITEMS_PER_PAGE ? (
                  <div className="flex select-none flex-wrap items-center justify-between gap-2 pt-4">
                    <span className="text-xs text-[var(--scms-text-muted)] tabular-nums">
                      Hiển thị {(currentPage - 1) * ITEMS_PER_PAGE + 1} -{' '}
                      {Math.min(currentPage * ITEMS_PER_PAGE, totalItems)} trên tổng số{' '}
                      <strong className="text-[var(--scms-text)]">{totalItems}</strong> hội viên
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                      >
                        Trước
                      </Button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNumber) => (
                        <button
                          key={pageNumber}
                          type="button"
                          onClick={() => setCurrentPage(pageNumber)}
                          className={`flex h-8 w-8 items-center justify-center rounded-[var(--scms-radius-btn)] text-xs font-semibold transition-colors ${
                            currentPage === pageNumber
                              ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)]'
                              : 'border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface-hover)] hover:text-[var(--scms-text)]'
                          }`}
                        >
                          {pageNumber}
                        </button>
                      ))}
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={currentPage === totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                      >
                        Sau
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </SectionCard>

          {/* Right Card: Package Donut + Growth Trend Line Chart */}
          <SectionCard
            className="shrink-0 xl:w-[360px]"
            title="Phân bổ theo loại gói"
            subtitle="Tỷ trọng gói tập đang hiệu lực"
          >
            <div className="flex flex-col gap-5">
              {packageBreakdown.length === 0 ? (
                <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-6 text-center text-xs text-[var(--scms-text-muted)]">
                  Chưa có gói tập nào đang hoạt động.
                </div>
              ) : (
                <>
                  <div className="flex h-36 items-center justify-center">
                    <div className="relative size-[134px]">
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
                          stroke="var(--scms-border)"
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
                        <span className="text-[10px] text-[var(--scms-text-muted)]">
                          Gói hiệu lực
                        </span>
                        <span className="text-base font-extrabold text-[var(--scms-text)] tabular-nums">
                          {formatInteger(packageTotal)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    {donutSegments.map((segment) => (
                      <div
                        key={segment.packageId ?? segment.packageName}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <div
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ background: segment.color }}
                          />
                          <span className="truncate text-[var(--scms-text-secondary)]">
                            {segment.packageName}
                          </span>
                        </div>
                        <span className="shrink-0 font-bold text-[var(--scms-text)] tabular-nums">
                          {formatPercent(segment.sharePercent)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* Growth Trend SVG Line Chart */}
              <div className="flex flex-col gap-3 border-t border-[var(--scms-border)] pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-[var(--scms-text)]">Xu hướng tăng trưởng</p>
                  <StatusBadge
                    label={`+${formatInteger(report.summary.newMembersInPeriod)} HV`}
                    tone="lime"
                    dot={false}
                  />
                </div>

                <div className="flex items-center gap-4 text-[11px] text-[var(--scms-text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#84cc16]" />
                    Hội viên mới
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#0ea5e9]" />
                    Gói đăng ký mới
                  </span>
                </div>

                {!lineChart.hasData ? (
                  <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] py-8 text-center text-xs text-[var(--scms-text-muted)]">
                    Chưa có lượt đăng ký mới trong kỳ chọn.
                  </div>
                ) : (
                  <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3">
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
                        stroke="var(--scms-border-strong)"
                        strokeWidth="1"
                      />
                      <line
                        x1="10"
                        y1="60"
                        x2="300"
                        y2="60"
                        stroke="var(--scms-border)"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      <path
                        d={lineChart.subPath}
                        stroke="#0ea5e9"
                        strokeWidth="2.2"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d={lineChart.memberPath}
                        stroke="#84cc16"
                        strokeWidth="2.5"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] text-[var(--scms-text-muted)] tabular-nums">
                      <span>{timeline[0]?.label ?? ''}</span>
                      <span>{timeline[Math.floor(timeline.length / 2)]?.label ?? ''}</span>
                      <span>{timeline[timeline.length - 1]?.label ?? ''}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </SectionCard>
        </div>
      )}

      {!loading && report ? (
        <>
          {/* Billing Cycle Breakdown + Plan Changes (Upgrade & Renewal) */}
          <div className="grid gap-5 xl:grid-cols-3">
            <SectionCard
              className="xl:col-span-2"
              title="Phân bổ Gói Tháng / Nhiều tháng / Gói Năm"
              subtitle="Phân tích số lượng gói đã thanh toán và hội viên theo từng chu kỳ trong kỳ"
            >
              {(report.byBillingCycle ?? []).length === 0 ? (
                <p className="text-sm text-[var(--scms-text-muted)]">
                  Chưa có dữ liệu phân bổ chu kỳ gói tập trong kỳ này.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  {(report.byBillingCycle ?? []).map((cycle, idx) => (
                    <div
                      key={cycle.cycleKey}
                      className="flex flex-col justify-between gap-2 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4"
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
                      <p className="font-display text-2xl font-extrabold text-[var(--scms-text)] tabular-nums">
                        {formatInteger(cycle.subscriptionCount)} gói
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--scms-border)]">
                        <div
                          style={{
                            width: `${Math.min(100, cycle.sharePercent)}%`,
                            background: SMARTGYM_DONUT_COLORS[idx % SMARTGYM_DONUT_COLORS.length],
                          }}
                          className="h-full rounded-full transition-all"
                        />
                      </div>
                      <p className="text-[11px] text-[var(--scms-text-muted)] tabular-nums">
                        {formatInteger(cycle.distinctMembers)} HV · {formatVndExact(cycle.revenue)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="Thống kê Nâng cấp & Gia hạn"
              subtitle="Số lượt đăng ký mới, gia hạn và nâng cấp gói trong kỳ"
              actions={<ArrowUpRight className="h-4 w-4 text-[var(--scms-accent-text)]" />}
            >
              {!report.planChanges ? (
                <p className="text-sm text-[var(--scms-text-muted)]">
                  Chưa có dữ liệu chuyển đổi gói tập.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3">
                      <p className="text-[11px] text-[var(--scms-text-muted)]">Gói mới</p>
                      <p className="mt-1 font-display text-xl font-extrabold text-[var(--scms-text)] tabular-nums">
                        {formatInteger(report.planChanges.newSubscriptionsCount)}
                      </p>
                    </div>
                    <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3">
                      <p className="text-[11px] text-[var(--scms-text-muted)]">Gia hạn</p>
                      <p className="mt-1 font-display text-xl font-extrabold text-[var(--scms-info-text)] tabular-nums">
                        {formatInteger(report.planChanges.renewalsCount)}
                      </p>
                    </div>
                    <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] p-3">
                      <p className="text-[11px] font-semibold text-[var(--scms-accent-text)]">
                        Nâng cấp
                      </p>
                      <p className="mt-1 font-display text-xl font-extrabold text-[var(--scms-text)] tabular-nums">
                        {formatInteger(report.planChanges.upgradesCount)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[var(--scms-accent-text)]">
                      Doanh thu từ nâng cấp gói
                    </span>
                    <span className="font-extrabold text-[var(--scms-text)] tabular-nums">
                      {formatVndExact(report.planChanges.upgradeRevenue)}
                    </span>
                  </div>
                </div>
              )}
            </SectionCard>
          </div>

          {/* Accounting & Cash-Flow Note */}
          <SectionCard>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-accent-text)]">
                <Calculator className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="text-sm font-bold text-[var(--scms-text)]">
                  Mô hình Kế toán &amp; Dòng tiền
                </h3>
                <p className="text-xs leading-relaxed text-[var(--scms-text-secondary)]">
                  Doanh thu gói tập áp dụng nguyên tắc{' '}
                  <strong className="text-[var(--scms-text)]">
                    Doanh thu gộp − Giảm giá = Doanh thu thuần (Dòng tiền thực thu)
                  </strong>
                  . Chỉ tiêu <strong>Lợi nhuận ròng</strong> cần tích hợp thêm phân hệ hạch toán
                  chi phí vận hành ở giai đoạn mở rộng tiếp theo.
                </p>
              </div>
            </div>
          </SectionCard>
        </>
      ) : null}
    </div>
  );
}
