import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Flame,
  RefreshCw,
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
  type StatusTone,
} from '@/components/ui';
import { classBookingReportApi } from '../api/classBookingReportApi';
import type {
  ClassReportExportFormat,
  ClassReportQuery,
  ClassReportSummary,
  ReportFacilityOption,
} from '../types/classBookingReport';
import type { ReportSportOption } from '../types/memberRevenueReport';
import {
  formatDateTimeVn,
  formatDateVn,
  formatInteger,
  formatPercent,
  getMonthStartIso,
  getReportErrorMessage,
  getVietnamTodayIso,
  getYearStartIso,
  shiftIsoDate,
} from './reportFormatters';

export interface ClassReportQueryState {
  query: ClassReportQuery;
  loading: boolean;
  hasInvalidRange: boolean;
}

interface ClassReportSectionProps {
  sports?: ReportSportOption[];
  facilities?: ReportFacilityOption[];
  refreshKey?: number;
  showExportActions?: boolean;
  onReportLoaded?: (report: ClassReportSummary, query: ClassReportQuery) => void;
  onQueryStateChange?: (state: ClassReportQueryState) => void;
}

type DatePresetKey = '7d' | '30d' | '90d' | 'month' | 'year' | 'custom';

const SPORT_COLORS = ['#84cc16', '#0ea5e9', '#f97316', '#8b5cf6', '#a3e635'];
const CLASS_ROWS_PER_PAGE = 10;

function getLifecycleStatusTone(status: string): StatusTone {
  switch (status.toLowerCase()) {
    case 'active':
      return 'lime';
    case 'pending':
      return 'amber';
    case 'rejected':
      return 'rose';
    case 'cancelled':
      return 'orange';
    default:
      return 'slate';
  }
}

function getLifecycleStatusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case 'active':
      return 'Đang mở';
    case 'pending':
      return 'Chờ duyệt';
    case 'rejected':
      return 'Từ chối';
    case 'cancelled':
      return 'Đã hủy';
    default:
      return status;
  }
}

function getStatusBarFill(status: string): string {
  switch (status.toLowerCase()) {
    case 'active':
      return '#84cc16';
    case 'pending':
      return '#f59e0b';
    case 'rejected':
      return '#dc2626';
    case 'cancelled':
      return '#f97316';
    default:
      return '#64748b';
  }
}

export function ClassReportSection({
  sports,
  facilities,
  refreshKey = 0,
  showExportActions = true,
  onReportLoaded,
  onQueryStateChange,
}: ClassReportSectionProps = {}) {
  const todayIso = useMemo(() => getVietnamTodayIso(), []);

  const [preset, setPreset] = useState<DatePresetKey>('30d');
  const [fromDate, setFromDate] = useState(() => shiftIsoDate(todayIso, -29));
  const [toDate, setToDate] = useState(() => todayIso);
  const [sportId, setSportId] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [roomInput, setRoomInput] = useState('');
  const [approvalStatus, setApprovalStatus] = useState('');
  const [classSearch, setClassSearch] = useState('');

  const [internalFacilities, setInternalFacilities] = useState<ReportFacilityOption[]>([]);
  const [localRefreshTick, setLocalRefreshTick] = useState(0);
  const [exportingFormat, setExportingFormat] = useState<ClassReportExportFormat | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    variant: 'error' | 'success';
    message: string;
  } | null>(null);

  const [report, setReport] = useState<ClassReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const [classPage, setClassPage] = useState(1);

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

  const needsFacilities = facilities === undefined;
  useEffect(() => {
    if (!needsFacilities) return;
    const controller = new AbortController();
    void classBookingReportApi.getFacilityOptions(controller.signal).then((data) => {
      if (!controller.signal.aborted) {
        setInternalFacilities(data);
      }
    });
    return () => controller.abort();
  }, [needsFacilities, localRefreshTick, refreshKey]);

  const resolvedSports = sports ?? [];
  const resolvedFacilities = facilities ?? internalFacilities;

  const activeQuery = useMemo<ClassReportQuery>(
    () => ({
      from: fromDate,
      to: toDate,
      sportId: sportId || undefined,
      facilityId: facilityId || undefined,
      room: roomInput.trim() || undefined,
      approvalStatus: approvalStatus || undefined,
    }),
    [approvalStatus, facilityId, fromDate, roomInput, sportId, toDate],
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
      const data = await classBookingReportApi.getClassReport(activeQuery, controller.signal);
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;
      setReport(data);
      setHoveredHour(null);
      setClassPage(1);
      onReportLoadedRef.current?.(data, activeQuery);
    } catch (error) {
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;
      setReport(null);
      setErrorMsg(getReportErrorMessage(error, 'Không thể tải báo cáo hiệu suất lớp học.'));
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

  const handleExport = async (format: ClassReportExportFormat) => {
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
      const fileName = await classBookingReportApi.downloadClassReport(activeQuery, format);
      setExportFeedback({
        variant: 'success',
        message: `Đã xuất báo cáo hiệu suất lớp (${fileName}).`,
      });
    } catch (error) {
      setExportFeedback({
        variant: 'error',
        message: getReportErrorMessage(error, 'Không thể xuất file báo cáo lớp học.'),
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

  const peakHours = report?.peakHours ?? [];
  const maxPeakOccupancy = useMemo(
    () => Math.max(100, ...peakHours.map((item) => item.occupancyPercent)),
    [peakHours],
  );

  const filteredClasses = useMemo(() => {
    const list = report?.classFillRates ?? [];
    const needle = classSearch.trim().toLowerCase();
    if (!needle) return list;
    return list.filter(
      (item) =>
        item.className.toLowerCase().includes(needle) ||
        item.sportName.toLowerCase().includes(needle) ||
        item.facilityName.toLowerCase().includes(needle) ||
        (item.coachName ?? '').toLowerCase().includes(needle) ||
        (item.room ?? '').toLowerCase().includes(needle),
    );
  }, [classSearch, report?.classFillRates]);

  const totalClassPages = Math.max(1, Math.ceil(filteredClasses.length / CLASS_ROWS_PER_PAGE));
  const paginatedClasses = filteredClasses.slice(
    (classPage - 1) * CLASS_ROWS_PER_PAGE,
    classPage * CLASS_ROWS_PER_PAGE,
  );

  return (
    <div className="space-y-5">
      {/* Filter Card */}
      <SectionCard>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--scms-text)]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
              <span>Bộ lọc hiệu suất lớp học &amp; công suất phòng</span>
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
                    PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={exportingFormat === 'xlsx'}
                    disabled={exportingFormat !== null || loading}
                    onClick={() => void handleExport('xlsx')}
                    leftIcon={
                      <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
                    }
                  >
                    Excel
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={exportingFormat === 'csv'}
                    disabled={exportingFormat !== null || loading}
                    onClick={() => void handleExport('csv')}
                    leftIcon={<Download className="h-3.5 w-3.5 text-[var(--scms-info-text)]" />}
                  >
                    CSV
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

            <label className="space-y-1.5">
              <span className="scms-label">Cơ sở</span>
              <select
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
                className="scms-select"
              >
                <option value="">Tất cả cơ sở</option>
                {resolvedFacilities.map((facility) => (
                  <option key={facility.id} value={facility.id}>
                    {facility.name}
                    {!facility.isActive ? ' (Ngừng HĐ)' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="scms-label">Phòng tập</span>
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="VD: Studio A..."
                className="scms-input"
              />
            </label>

            <label className="space-y-1.5">
              <span className="scms-label">Trạng thái duyệt</span>
              <select
                value={approvalStatus}
                onChange={(e) => setApprovalStatus(e.target.value)}
                className="scms-select"
              >
                <option value="">Tất cả</option>
                <option value="approved">Đã duyệt (approved)</option>
                <option value="pending">Chờ duyệt (pending)</option>
                <option value="rejected">Từ chối (rejected)</option>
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
          icon={Activity}
          title="Chưa có dữ liệu báo cáo lớp học"
          description="Thử thay đổi khoảng thời gian hoặc bộ lọc để tổng hợp lại hiệu suất lớp học."
        />
      ) : (
        <>
          {/* 4 Summary Tiles */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] p-4">
              <p className="text-xs font-semibold text-[var(--scms-accent-text)]">
                Công suất lấp đầy tổng
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                {formatPercent(report.occupancyPercent)}
              </p>
              <p className="mt-1 text-xs text-[var(--scms-text-secondary)] tabular-nums">
                {formatInteger(report.currentEnrolled)} / {formatInteger(report.capacity)} chỗ (
                {formatInteger(report.activeClasses)} lớp mở)
              </p>
            </div>

            <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-4 shadow-[var(--scms-shadow-card)]">
              <p className="text-xs font-semibold text-[var(--scms-text-muted)]">
                Tỷ lệ lấp đầy TB / lớp
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                {formatPercent(report.averageClassFillRatePercent)}
              </p>
              <p className="mt-1 text-xs text-[var(--scms-text-muted)] tabular-nums">
                Đầy chỗ: {formatInteger(report.fullClassesCount)} · Trống:{' '}
                {formatInteger(report.emptyClassesCount)} lớp
              </p>
            </div>

            <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-orange-border)] bg-[var(--scms-orange-bg)] p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--scms-orange-text)]">
                  Khung giờ cao điểm
                </p>
                <Flame className="h-4 w-4 text-[var(--scms-orange-text)]" aria-hidden="true" />
              </div>
              <p className="mt-1 font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                {report.peakHour ? report.peakHour.timeSlotLabel : '—'}
              </p>
              <p className="mt-1 text-xs text-[var(--scms-orange-text)] tabular-nums">
                {report.peakHour
                  ? `${formatPercent(report.peakHour.occupancyPercent)} · ${report.peakHour.activeClasses} lớp mở`
                  : 'Chưa ghi nhận giờ cao điểm'}
              </p>
            </div>

            <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-4 shadow-[var(--scms-shadow-card)]">
              <p className="text-xs font-semibold text-[var(--scms-text-muted)]">
                Tỷ lệ hủy &amp; từ chối đề xuất
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                {formatPercent(report.cancellationRatePercent)}
              </p>
              <p className="mt-1 text-xs text-[var(--scms-text-muted)] tabular-nums">
                Từ chối đề xuất: {formatPercent(report.proposalRejectionRatePercent)} · Tổng{' '}
                {formatInteger(report.totalClasses)} lớp
              </p>
            </div>
          </div>

          {/* Row 1: Peak Hour Bar Chart + Status & Sport Breakdown */}
          <div className="flex flex-col gap-5 xl:flex-row">
            <SectionCard
              className="min-w-0 flex-1"
              title={`Công suất theo khung giờ (${formatDateVn(report.fromDate)} – ${formatDateVn(report.toDate)})`}
              subtitle="Theo dõi phân bổ giờ cao điểm (màu cam) để tối ưu lịch mở lớp và phân bổ phòng tập."
              actions={
                <div className="flex items-center gap-3 text-xs text-[var(--scms-text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-[#f97316]" />
                    Giờ cao điểm
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-[#84cc16]" />
                    Bình thường
                  </span>
                </div>
              }
            >
              {peakHours.length === 0 ? (
                <div className="flex h-48 items-center justify-center rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] text-sm text-[var(--scms-text-muted)]">
                  Chưa có lớp mở nào trong khoảng thời gian đã chọn.
                </div>
              ) : (
                <div className="overflow-x-auto pt-10 pb-1">
                  <div className="flex min-w-[460px] flex-col gap-2">
                    <div className="flex h-44 items-end gap-2 border-b border-[var(--scms-border)] px-2 pb-1">
                      {peakHours.map((slot) => {
                        const heightPct =
                          slot.occupancyPercent > 0
                            ? Math.max(Math.round((slot.occupancyPercent / maxPeakOccupancy) * 100), 8)
                            : 4;
                        const active = hoveredHour === slot.hour || (hoveredHour === null && slot.isPeak);
                        return (
                          <button
                            key={slot.hour}
                            type="button"
                            onMouseEnter={() => setHoveredHour(slot.hour)}
                            onMouseLeave={() => setHoveredHour(null)}
                            onFocus={() => setHoveredHour(slot.hour)}
                            className="relative flex h-full min-w-[26px] flex-1 flex-col items-center justify-end focus:outline-none"
                            title={`${slot.timeSlotLabel}: ${formatPercent(slot.occupancyPercent)} (${slot.currentEnrolled}/${slot.capacity} chỗ · ${slot.activeClasses} lớp)`}
                          >
                            {active ? (
                              <div className="pointer-events-none absolute -top-9 left-1/2 z-10 -translate-x-1/2 rounded-md border border-[var(--scms-border)] bg-[var(--scms-surface)] px-2 py-0.5 shadow-sm">
                                <span className="whitespace-nowrap text-[10px] font-extrabold text-[var(--scms-text)] tabular-nums">
                                  {formatPercent(slot.occupancyPercent)} ({slot.currentEnrolled}/
                                  {slot.capacity})
                                </span>
                              </div>
                            ) : null}
                            <div
                              className={`w-full rounded-t-md transition-colors ${
                                slot.isPeak
                                  ? 'bg-[#f97316] hover:bg-[#ea580c]'
                                  : 'bg-[#84cc16]/85 hover:bg-[#a3e635]'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between gap-1 px-2">
                      {peakHours.map((slot) => (
                        <span
                          key={slot.hour}
                          className={`flex-1 truncate text-center text-[10px] tabular-nums ${
                            slot.isPeak
                              ? 'font-bold text-[var(--scms-orange-text)]'
                              : 'text-[var(--scms-text-muted)]'
                          }`}
                        >
                          {String(slot.hour).padStart(2, '0')}h
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Lifecycle Status Breakdown */}
              {report.statusBreakdown.length > 0 ? (
                <div className="mt-5 grid gap-3 border-t border-[var(--scms-border)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
                  {report.statusBreakdown.map((item) => (
                    <div
                      key={item.status}
                      className="flex flex-col gap-1.5 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3.5 py-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--scms-text)]">
                          {item.displayName}
                        </span>
                        <span className="font-bold text-[var(--scms-text-secondary)] tabular-nums">
                          {formatInteger(item.count)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--scms-border)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, item.sharePercent)}%`,
                            background: getStatusBarFill(item.status),
                          }}
                        />
                      </div>
                      <span className="text-[11px] text-[var(--scms-text-muted)] tabular-nums">
                        {formatPercent(item.sharePercent)} tổng lớp
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </SectionCard>

            {/* Right: Sport Occupancy Breakdown */}
            <SectionCard
              className="shrink-0 xl:w-[380px]"
              title="Công suất theo bộ môn"
              subtitle="Tỷ lệ lấp đầy ghế trên các lớp đang mở theo từng bộ môn"
            >
              {report.bySport.length === 0 ? (
                <p className="text-sm text-[var(--scms-text-muted)]">
                  Chưa có dữ liệu công suất theo bộ môn.
                </p>
              ) : (
                <div className="flex flex-col gap-4">
                  {report.bySport.map((sp, idx) => (
                    <div key={sp.id ?? sp.name} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ background: SPORT_COLORS[idx % SPORT_COLORS.length] }}
                          />
                          <span className="truncate font-semibold text-[var(--scms-text)]">
                            {sp.name}
                          </span>
                        </div>
                        <span className="shrink-0 font-bold text-[var(--scms-text)] tabular-nums">
                          {formatPercent(sp.occupancyPercent)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--scms-surface-alt)]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, sp.occupancyPercent)}%`,
                            background: SPORT_COLORS[idx % SPORT_COLORS.length],
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--scms-text-muted)] tabular-nums">
                        <span>{formatInteger(sp.activeClasses)} lớp đang mở</span>
                        <span>
                          {formatInteger(sp.currentEnrolled)} / {formatInteger(sp.capacity)} chỗ
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>

          {/* Row 2: Facility & Room Utilization */}
          <SectionCard
            title="Công suất khai thác theo Cơ sở & Phòng tập"
            subtitle="Tổng hợp số lớp hoạt động, chờ duyệt, hủy và mức độ sử dụng sức chứa từng phòng."
            noPadding
          >
            {report.byFacilityRoom.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--scms-text-muted)]">
                Chưa có dữ liệu sử dụng cơ sở / phòng tập trong kỳ này.
              </div>
            ) : (
              <div className="scms-table-wrap rounded-none border-x-0 border-t-0">
                <table className="scms-table min-w-[720px]">
                  <thead>
                    <tr>
                      <th className="scms-th">Cơ sở / Phòng</th>
                      <th className="scms-th text-right">Lớp mở</th>
                      <th className="scms-th text-right">Chờ duyệt</th>
                      <th className="scms-th text-right">Đã hủy</th>
                      <th className="scms-th text-right">Đăng ký / Sức chứa</th>
                      <th className="scms-th w-48">Tỷ lệ lấp đầy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.byFacilityRoom.map((row) => (
                      <tr
                        key={`${row.facilityId ?? 'none'}-${row.room}`}
                        className="scms-tr"
                      >
                        <td className="scms-td">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-accent-text)]">
                              <Building2 className="h-4 w-4" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[var(--scms-text)]">
                                {row.facilityName}
                              </p>
                              <p className="truncate text-xs text-[var(--scms-text-muted)]">
                                Phòng: {row.room}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="scms-td text-right font-semibold text-[var(--scms-text)] tabular-nums">
                          {formatInteger(row.activeClasses)}
                        </td>
                        <td className="scms-td text-right text-[var(--scms-warn-text)] tabular-nums">
                          {formatInteger(row.pendingClasses)}
                        </td>
                        <td className="scms-td text-right text-[var(--scms-danger-text)] tabular-nums">
                          {formatInteger(row.cancelledClasses)}
                        </td>
                        <td className="scms-td text-right font-semibold text-[var(--scms-text)] tabular-nums">
                          {formatInteger(row.currentEnrolled)} / {formatInteger(row.capacity)}
                        </td>
                        <td className="scms-td">
                          <div className="flex items-center gap-2.5">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--scms-surface-alt)]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, row.occupancyPercent)}%`,
                                  background:
                                    row.occupancyPercent >= 85
                                      ? '#f97316'
                                      : row.occupancyPercent >= 50
                                        ? '#84cc16'
                                        : '#0ea5e9',
                                }}
                              />
                            </div>
                            <span className="w-12 text-right text-xs font-bold text-[var(--scms-text)] tabular-nums">
                              {formatPercent(row.occupancyPercent)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          {/* Row 3: Class Fill Rate Detail Table */}
          <SectionCard
            title={`Chi tiết tỷ lệ lấp đầy từng lớp (${formatInteger(filteredClasses.length)} lớp)`}
            subtitle="Theo dõi sức chứa, số học viên đã ghi danh và chỗ trống còn lại của từng lớp học."
            actions={
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--scms-text-muted)]" />
                <input
                  type="search"
                  value={classSearch}
                  onChange={(e) => {
                    setClassSearch(e.target.value);
                    setClassPage(1);
                  }}
                  placeholder="Tìm lớp, HLV, bộ môn..."
                  aria-label="Tìm kiếm lớp học"
                  className="scms-input pl-9"
                />
              </div>
            }
            noPadding
          >
            {paginatedClasses.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--scms-text-muted)]">
                Không có lớp học nào khớp bộ lọc tìm kiếm.
              </div>
            ) : (
              <>
                <div className="scms-table-wrap rounded-none border-x-0 border-t-0">
                  <table className="scms-table min-w-[880px]">
                    <thead>
                      <tr>
                        <th className="scms-th">Lớp học &amp; Bộ môn</th>
                        <th className="scms-th">Cơ sở / Phòng</th>
                        <th className="scms-th">Huấn luyện viên</th>
                        <th className="scms-th">Lịch học (UTC+7)</th>
                        <th className="scms-th">Trạng thái</th>
                        <th className="scms-th text-right">Sĩ số</th>
                        <th className="scms-th w-40">Lấp đầy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedClasses.map((cls) => (
                        <tr key={cls.classId} className="scms-tr">
                          <td className="scms-td">
                            <p className="font-semibold text-[var(--scms-text)]">{cls.className}</p>
                            <p className="text-xs text-[var(--scms-text-muted)]">{cls.sportName}</p>
                          </td>
                          <td className="scms-td">
                            <p className="text-xs font-medium text-[var(--scms-text-secondary)]">
                              {cls.facilityName}
                            </p>
                            <p className="text-xs text-[var(--scms-text-muted)]">
                              {cls.room ?? 'Chưa gán phòng'}
                            </p>
                          </td>
                          <td className="scms-td text-xs font-medium text-[var(--scms-text-secondary)]">
                            {cls.coachName ?? 'Chưa phân công'}
                          </td>
                          <td className="scms-td whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--scms-text-secondary)] tabular-nums">
                              <Clock className="h-3.5 w-3.5 text-[var(--scms-text-muted)]" />
                              {formatDateTimeVn(cls.scheduleTimeUtc)}
                            </span>
                            <p className="mt-0.5 text-[11px] text-[var(--scms-text-muted)] tabular-nums">
                              {cls.durationMinutes} phút
                            </p>
                          </td>
                          <td className="scms-td">
                            <StatusBadge
                              label={getLifecycleStatusLabel(cls.lifecycleStatus)}
                              tone={getLifecycleStatusTone(cls.lifecycleStatus)}
                            />
                          </td>
                          <td className="scms-td text-right tabular-nums">
                            <p className="font-bold text-[var(--scms-text)]">
                              {cls.currentEnrolled} / {cls.capacity}
                            </p>
                            <p className="text-[11px] text-[var(--scms-text-muted)]">
                              Còn {cls.availableSpots} chỗ
                            </p>
                          </td>
                          <td className="scms-td">
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--scms-surface-alt)]">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, cls.fillRatePercent)}%`,
                                    background:
                                      cls.fillRatePercent >= 90
                                        ? '#f97316'
                                        : cls.fillRatePercent >= 50
                                          ? '#84cc16'
                                          : '#0ea5e9',
                                  }}
                                />
                              </div>
                              <span className="w-11 text-right text-xs font-bold text-[var(--scms-text)] tabular-nums">
                                {formatPercent(cls.fillRatePercent)}
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {totalClassPages > 1 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--scms-border)] px-6 py-3.5 text-xs text-[var(--scms-text-muted)]">
                    <span className="tabular-nums">
                      Trang <strong className="text-[var(--scms-text)]">{classPage}</strong> /{' '}
                      {totalClassPages} · Tổng{' '}
                      <strong className="text-[var(--scms-text)]">{filteredClasses.length}</strong>{' '}
                      lớp
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={classPage <= 1}
                        onClick={() => setClassPage((p) => Math.max(1, p - 1))}
                        leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                      >
                        Trước
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={classPage >= totalClassPages}
                        onClick={() => setClassPage((p) => Math.min(totalClassPages, p + 1))}
                        rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                      >
                        Sau
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </SectionCard>
        </>
      )}
    </div>
  );
}
