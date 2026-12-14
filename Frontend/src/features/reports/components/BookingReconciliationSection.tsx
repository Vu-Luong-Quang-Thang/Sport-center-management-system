import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  Scale,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  SectionCard,
  SkeletonCard,
  StatusBadge,
} from '@/components/ui';
import { classBookingReportApi } from '../api/classBookingReportApi';
import type { BookingReportQuery, BookingReportSummary } from '../types/classBookingReport';
import {
  formatDateTimeVn,
  formatInteger,
  formatPercent,
  getMonthStartIso,
  getReportErrorMessage,
  getVietnamTodayIso,
  getYearStartIso,
  shiftIsoDate,
} from './reportFormatters';

export interface BookingReportQueryState {
  query: BookingReportQuery;
  loading: boolean;
  hasInvalidRange: boolean;
}

interface BookingReconciliationSectionProps {
  refreshKey?: number;
  showExportActions?: boolean;
  onReportLoaded?: (report: BookingReportSummary, query: BookingReportQuery) => void;
  onQueryStateChange?: (state: BookingReportQueryState) => void;
}

type DatePresetKey = '7d' | '30d' | '90d' | 'month' | 'year' | 'custom';

export function BookingReconciliationSection({
  refreshKey = 0,
  showExportActions = true,
  onReportLoaded,
  onQueryStateChange,
}: BookingReconciliationSectionProps = {}) {
  const todayIso = useMemo(() => getVietnamTodayIso(), []);

  const [preset, setPreset] = useState<DatePresetKey>('30d');
  const [fromDate, setFromDate] = useState(() => shiftIsoDate(todayIso, -29));
  const [toDate, setToDate] = useState(() => todayIso);
  const [onlyDiscrepancies, setOnlyDiscrepancies] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [localRefreshTick, setLocalRefreshTick] = useState(0);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<{
    variant: 'error' | 'success';
    message: string;
  } | null>(null);

  const [report, setReport] = useState<BookingReportSummary | null>(null);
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

  const activeQuery = useMemo<BookingReportQuery>(
    () => ({
      from: fromDate,
      to: toDate,
    }),
    [fromDate, toDate],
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
      const data = await classBookingReportApi.getBookingReport(activeQuery, controller.signal);
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;
      setReport(data);
      onReportLoadedRef.current?.(data, activeQuery);
    } catch (error) {
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;
      setReport(null);
      setErrorMsg(getReportErrorMessage(error, 'Không thể tải dữ liệu đối soát đặt lớp.'));
    } finally {
      if (!controller.signal.aborted && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [activeQuery, fromDate, toDate]);

  useEffect(() => {
    void loadReport();
    return () => abortRef.current?.abort();
  }, [loadReport, localRefreshTick, refreshKey]);

  const handleExportCsv = async () => {
    if (fromDate > toDate) {
      setExportFeedback({
        variant: 'error',
        message: 'Ngày bắt đầu không được lớn hơn ngày kết thúc.',
      });
      return;
    }

    setExportingCsv(true);
    setExportFeedback(null);
    try {
      const fileName = await classBookingReportApi.downloadBookingReportCsv(activeQuery);
      setExportFeedback({
        variant: 'success',
        message: `Đã xuất báo cáo đối soát booking (${fileName}).`,
      });
    } catch (error) {
      setExportFeedback({
        variant: 'error',
        message: getReportErrorMessage(error, 'Không thể xuất file CSV đối soát booking.'),
      });
    } finally {
      setExportingCsv(false);
    }
  };

  const applyPreset = (nextPreset: Exclude<DatePresetKey, 'custom'>) => {
    setPreset(nextPreset);
    setToDate(todayIso);
    if (nextPreset === '7d') {
      setFromDate(shiftIsoDate(todayIso, -6));
    } else if (nextPreset === '30d') {
      setFromDate(shiftIsoDate(todayIso, -29));
    } else if (nextPreset === '90d') {
      setFromDate(shiftIsoDate(todayIso, -89));
    } else if (nextPreset === 'month') {
      setFromDate(getMonthStartIso(todayIso));
    } else {
      setFromDate(getYearStartIso(todayIso));
    }
  };

  const statusItems = useMemo(() => {
    if (!report) return [];
    const denominator = Math.max(1, report.total);
    return [
      {
        key: 'confirmed',
        label: 'Đã xác nhận (Confirmed)',
        count: report.confirmed,
        share: (report.confirmed * 100) / denominator,
        color: '#84cc16',
        badgeTone: 'lime' as const,
      },
      {
        key: 'pending',
        label: 'Chờ xác nhận (Pending)',
        count: report.pending,
        share: (report.pending * 100) / denominator,
        color: '#f59e0b',
        badgeTone: 'amber' as const,
      },
      {
        key: 'waiting',
        label: 'Danh sách chờ (Waiting)',
        count: report.waiting,
        share: (report.waiting * 100) / denominator,
        color: '#0ea5e9',
        badgeTone: 'sky' as const,
      },
      {
        key: 'cancelled',
        label: 'Hội viên hủy (Cancelled)',
        count: report.cancelled,
        share: (report.cancelled * 100) / denominator,
        color: '#f97316',
        badgeTone: 'orange' as const,
      },
      {
        key: 'rejected',
        label: 'Bị từ chối (Rejected)',
        count: report.rejected,
        share: (report.rejected * 100) / denominator,
        color: '#dc2626',
        badgeTone: 'rose' as const,
      },
      {
        key: 'class_cancelled',
        label: 'Lớp bị hủy (Class Cancelled)',
        count: report.classCancelled,
        share: (report.classCancelled * 100) / denominator,
        color: '#8b5cf6',
        badgeTone: 'violet' as const,
      },
    ];
  }, [report]);

  const filteredReconciliation = useMemo(() => {
    const rows = report?.reconciliation ?? [];
    const needle = searchTerm.trim().toLowerCase();
    return rows.filter((row) => {
      if (onlyDiscrepancies && !row.hasDiscrepancy) return false;
      if (
        needle &&
        !row.className.toLowerCase().includes(needle) &&
        !(row.roomName ?? '').toLowerCase().includes(needle)
      )
        return false;
      return true;
    });
  }, [onlyDiscrepancies, report?.reconciliation, searchTerm]);

  return (
    <div className="space-y-5">
      {/* Filter Card */}
      <SectionCard>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--scms-text)]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
              <span>Bộ lọc đối soát trạng thái đặt lớp &amp; sĩ số</span>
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
                    loading={exportingCsv}
                    disabled={exportingCsv || loading}
                    onClick={() => void handleExportCsv()}
                    leftIcon={<Download className="h-3.5 w-3.5 text-[var(--scms-info-text)]" />}
                  >
                    Xuất CSV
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

          <div className="grid gap-3 border-t border-[var(--scms-border)] pt-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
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
              <span className="scms-label">Tìm theo lớp hoặc phòng</span>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--scms-text-muted)]" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Nhập tên lớp hoặc phòng..."
                  className="scms-input pl-9"
                />
              </div>
            </label>

            <label className="flex h-10 cursor-pointer items-center gap-2.5 rounded-[var(--scms-radius-input)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3.5 text-xs font-semibold text-[var(--scms-text)]">
              <input
                type="checkbox"
                checked={onlyDiscrepancies}
                onChange={(e) => setOnlyDiscrepancies(e.target.checked)}
                className="h-4 w-4 accent-[#84cc16]"
              />
              <span>Chỉ hiện lớp lệch sĩ số</span>
            </label>
          </div>
        </div>
      </SectionCard>

      {showExportActions && exportFeedback ? (
        <AlertBanner variant={exportFeedback.variant} message={exportFeedback.message} />
      ) : null}
      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}

      {loading ? (
        <div className="space-y-4">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : !report ? (
        <EmptyState
          icon={Scale}
          title="Chưa có dữ liệu đối soát booking"
          description="Thử chọn khoảng thời gian khác để kiểm tra trạng thái đặt lớp và đối soát sĩ số."
        />
      ) : (
        <>
          {/* Integrity Status Banner */}
          {report.discrepancyClassesCount > 0 ? (
            <AlertBanner
              variant="warning"
              title={`Phát hiện ${formatInteger(report.discrepancyClassesCount)} lớp có chênh lệch sĩ số`}
              message="Giá trị sĩ số ghi nhận trên lớp không khớp với tổng số lượt đặt chiếm chỗ (chờ xác nhận + đã xác nhận). Vui lòng kiểm tra chi tiết ở bảng đối soát bên dưới."
            />
          ) : (
            <AlertBanner
              variant="success"
              title="Dữ liệu đối soát sĩ số khớp 100%"
              message={`Toàn bộ ${formatInteger(report.reconciliation.length)} lớp trong kỳ báo cáo đều có sĩ số ghi nhận trên lớp trùng khớp với tổng lượt đặt chiếm chỗ.`}
            />
          )}

          {/* Top 4 Booking Reconciliation Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-4 shadow-[var(--scms-shadow-card)]">
              <p className="text-xs font-semibold text-[var(--scms-text-muted)]">
                Tổng lượt đặt lớp
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                {formatInteger(report.total)}
              </p>
              <p className="mt-1 text-xs text-[var(--scms-text-muted)] tabular-nums">
                Đủ 6 trạng thái trong kỳ
              </p>
            </div>

            <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] p-4">
              <p className="text-xs font-semibold text-[var(--scms-accent-text)]">
                Ghế đang chiếm chỗ
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                {formatInteger(report.occupyingSeats)}
              </p>
              <p className="mt-1 text-xs text-[var(--scms-accent-text)] tabular-nums">
                Confirmed ({formatInteger(report.confirmed)}) + Pending (
                {formatInteger(report.pending)})
              </p>
            </div>

            <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-orange-border)] bg-[var(--scms-orange-bg)] p-4">
              <p className="text-xs font-semibold text-[var(--scms-orange-text)]">
                Tỷ lệ hủy đặt lớp
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                {formatPercent(report.cancellationRatePercent)}
              </p>
              <p className="mt-1 text-xs text-[var(--scms-orange-text)] tabular-nums">
                HV hủy: {formatInteger(report.cancelled)} · Hủy lớp:{' '}
                {formatInteger(report.classCancelled)}
              </p>
            </div>

            <div
              className={`rounded-[var(--scms-radius-card)] border p-4 ${
                report.discrepancyClassesCount > 0
                  ? 'border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)]'
                  : 'border-[var(--scms-success-border)] bg-[var(--scms-success-bg)]'
              }`}
            >
              <p
                className={`text-xs font-semibold ${
                  report.discrepancyClassesCount > 0
                    ? 'text-[var(--scms-danger-text)]'
                    : 'text-[var(--scms-success-text)]'
                }`}
              >
                Lớp lệch sĩ số
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                {formatInteger(report.discrepancyClassesCount)}
              </p>
              <p
                className={`mt-1 text-xs tabular-nums ${
                  report.discrepancyClassesCount > 0
                    ? 'text-[var(--scms-danger-text)]'
                    : 'text-[var(--scms-success-text)]'
                }`}
              >
                Trên {formatInteger(report.reconciliation.length)} lớp được kiểm tra
              </p>
            </div>
          </div>

          {/* 6 Booking Statuses Breakdown */}
          <SectionCard
            title="Phân bổ 6 trạng thái đặt lớp"
            subtitle={`Phạm vi dữ liệu UTC+7: ${formatDateTimeVn(report.fromUtc)} → ${formatDateTimeVn(report.toUtc)}`}
          >
            <div className="space-y-4">
              {/* Segmented Stacked Bar */}
              {report.total > 0 ? (
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--scms-surface-alt)]">
                  {statusItems
                    .filter((s) => s.count > 0)
                    .map((s) => (
                      <div
                        key={s.key}
                        style={{ width: `${s.share}%`, background: s.color }}
                        title={`${s.label}: ${formatInteger(s.count)} (${formatPercent(s.share)})`}
                        className="h-full transition-all"
                      />
                    ))}
                </div>
              ) : null}

              {/* 6 Status Cards */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {statusItems.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ background: item.color }}
                        />
                        <p className="truncate text-xs font-semibold text-[var(--scms-text)]">
                          {item.label}
                        </p>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--scms-text-muted)] tabular-nums">
                        Tỷ trọng: {formatPercent(item.share)}
                      </p>
                    </div>
                    <span className="font-display text-2xl font-extrabold text-[var(--scms-text)] tabular-nums">
                      {formatInteger(item.count)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </SectionCard>

          {/* Seat Reconciliation Table */}
          <SectionCard
            title="Bảng đối soát sĩ số theo lớp (Sĩ số ghi nhận trên lớp vs Booking chiếm chỗ)"
            subtitle="So sánh sĩ số ghi nhận trên lớp với tổng số lượt đặt ở trạng thái chiếm chỗ."
            actions={
              <StatusBadge
                label={`${formatInteger(filteredReconciliation.length)} lớp`}
                tone={report.discrepancyClassesCount > 0 ? 'amber' : 'lime'}
                dot={false}
              />
            }
            noPadding
          >
            {filteredReconciliation.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--scms-text-muted)]">
                {onlyDiscrepancies
                  ? 'Không có lớp học nào bị lệch sĩ số trong kỳ báo cáo này.'
                  : 'Chưa có lớp học nào cần đối soát trong khoảng thời gian đã chọn.'}
              </div>
            ) : (
              <div className="scms-table-wrap rounded-none border-x-0 border-t-0">
                <table className="scms-table min-w-[860px]">
                  <thead>
                    <tr>
                      <th className="scms-th">Lớp học</th>
                      <th className="scms-th">Lịch học (UTC+7)</th>
                      <th className="scms-th text-right">Sức chứa</th>
                      <th className="scms-th text-right">Ghi nhận (Enrolled)</th>
                      <th className="scms-th text-right">Booking chiếm chỗ</th>
                      <th className="scms-th text-right">Chênh lệch</th>
                      <th className="scms-th text-right">Chờ / Hủy</th>
                      <th className="scms-th text-right">Kết quả</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReconciliation.map((item) => {
                      const diff = item.recordedEnrolled - item.occupyingBookings;
                      return (
                        <tr
                          key={item.classId}
                          className={`scms-tr ${
                            item.hasDiscrepancy ? 'bg-[var(--scms-danger-bg)]/60' : ''
                          }`}
                        >
                          <td className="scms-td">
                            <p className="font-semibold text-[var(--scms-text)]">
                              {item.className}
                            </p>
                            <p className="font-mono text-[11px] text-[var(--scms-text-muted)]">
                              {item.classId.slice(0, 8).toUpperCase()}
                            </p>
                            <p className="text-[11px] text-[var(--scms-text-muted)]">
                              {item.roomName ?? 'Chưa gán phòng'}
                            </p>
                          </td>
                          <td className="scms-td whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--scms-text-secondary)] tabular-nums">
                              <Clock className="h-3.5 w-3.5 text-[var(--scms-text-muted)]" />
                              {formatDateTimeVn(item.scheduleTimeUtc)}
                            </span>
                          </td>
                          <td className="scms-td text-right text-[var(--scms-text-secondary)] tabular-nums">
                            {formatInteger(item.capacity)}
                            {item.roomMaxCapacity !== null &&
                            item.classCapacity !== item.roomMaxCapacity ? (
                              <span className="block text-[10px] text-[var(--scms-text-muted)]">
                                Lớp {formatInteger(item.classCapacity)} · Phòng{' '}
                                {formatInteger(item.roomMaxCapacity)}
                              </span>
                            ) : null}
                          </td>
                          <td className="scms-td text-right font-bold text-[var(--scms-text)] tabular-nums">
                            {formatInteger(item.recordedEnrolled)}
                          </td>
                          <td className="scms-td text-right font-bold text-[var(--scms-text)] tabular-nums">
                            {formatInteger(item.occupyingBookings)}
                          </td>
                          <td className="scms-td text-right font-mono text-xs font-extrabold tabular-nums">
                            <span
                              className={
                                diff !== 0
                                  ? 'text-[var(--scms-danger-text)]'
                                  : 'text-[var(--scms-success-text)]'
                              }
                            >
                              {diff > 0 ? `+${diff}` : String(diff)}
                            </span>
                          </td>
                          <td className="scms-td text-right text-xs text-[var(--scms-text-muted)] tabular-nums">
                            {formatInteger(item.waitingBookings)} chờ ·{' '}
                            {formatInteger(item.cancelledBookings)} hủy
                          </td>
                          <td className="scms-td text-right">
                            {item.hasDiscrepancy ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--scms-danger-text)]">
                                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                Lệch sĩ số
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--scms-success-text)]">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                Khớp
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </>
      )}
    </div>
  );
}
