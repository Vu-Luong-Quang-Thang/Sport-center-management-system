import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { catalogApi } from '@/features/catalog/api/catalogApi';
import type { FacilityItem } from '@/features/catalog/types/catalog';
import { classBookingReportApi } from '../api/classBookingReportApi';
import type {
  ClassReportExportFormat,
  ClassReportQuery,
  ClassReportSummary,
} from '../types/classBookingReport';
import type { ReportSportOption } from '../types/memberRevenueReport';
import {
  formatInteger,
  formatPercent,
  getMonthStartIso,
  getReportErrorMessage,
  getVietnamTodayIso,
  shiftIsoDate,
} from './reportFormatters';

interface ClassReportSectionProps {
  sports?: ReportSportOption[];
  refreshKey?: number;
}

type DatePresetKey = '7d' | '30d' | 'month' | 'custom';

export function ClassReportSection({ sports = [], refreshKey = 0 }: ClassReportSectionProps) {
  const todayIso = useMemo(() => getVietnamTodayIso(), []);
  const [preset, setPreset] = useState<DatePresetKey>('30d');
  const [fromDate, setFromDate] = useState(() => shiftIsoDate(todayIso, -29));
  const [toDate, setToDate] = useState(() => todayIso);
  const [sportId, setSportId] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [room, setRoom] = useState('');
  const [approvalStatus, setApprovalStatus] = useState('');

  const [facilities, setFacilities] = useState<FacilityItem[]>([]);
  const [report, setReport] = useState<ClassReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportingFormat, setExportingFormat] = useState<ClassReportExportFormat | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    variant: 'error' | 'success';
    message: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    catalogApi
      .getFacilities(true)
      .then((list) => {
        if (active) setFacilities(list);
      })
      .catch(() => {
        // Optional facility filter dropdown
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const query = useMemo<ClassReportQuery>(
    () => ({
      from: fromDate,
      to: toDate,
      sportId: sportId || undefined,
      facilityId: facilityId || undefined,
      room: room.trim() || undefined,
      approvalStatus: approvalStatus || undefined,
    }),
    [approvalStatus, facilityId, fromDate, room, sportId, toDate],
  );

  const loadReport = useCallback(async () => {
    if (fromDate > toDate) {
      setErrorMsg('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await classBookingReportApi.getClassReport(query, controller.signal);
      if (!controller.signal.aborted) {
        setReport(data);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setReport(null);
        setErrorMsg(getReportErrorMessage(error, 'Không thể tải báo cáo hiệu suất lớp học.'));
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [fromDate, query, toDate]);

  useEffect(() => {
    void loadReport();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadReport, refreshKey]);

  const applyPreset = (next: Exclude<DatePresetKey, 'custom'>) => {
    setPreset(next);
    setToDate(todayIso);
    if (next === '7d') setFromDate(shiftIsoDate(todayIso, -6));
    else if (next === '30d') setFromDate(shiftIsoDate(todayIso, -29));
    else setFromDate(getMonthStartIso(todayIso));
  };

  const handleExport = async (format: ClassReportExportFormat) => {
    if (fromDate > toDate) {
      setExportFeedback({ variant: 'error', message: 'Ngày bắt đầu không được lớn hơn ngày kết thúc.' });
      return;
    }
    setExportingFormat(format);
    setExportFeedback(null);
    try {
      const fileName = await classBookingReportApi.downloadClassReport(query, format);
      setExportFeedback({ variant: 'success', message: `Đã xuất báo cáo lớp học (${fileName}).` });
    } catch (error) {
      setExportFeedback({
        variant: 'error',
        message: getReportErrorMessage(error, 'Không thể xuất file báo cáo lớp học.'),
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const topClasses = useMemo(() => (report?.classFillRates ?? []).slice(0, 8), [report]);
  const peakHours = useMemo(() => (report?.peakHours ?? []).filter((p) => p.activeClasses > 0), [report]);
  const bySport = report?.bySport ?? [];
  const byRoom = report?.byFacilityRoom ?? [];

  return (
    <div className="space-y-6">
      {/* Filter & Export Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
            <span className="text-sm font-bold text-slate-900">Bộ lọc báo cáo lớp học</span>
            <div className="flex flex-wrap gap-1.5 pl-1">
              {(
                [
                  { key: '7d', label: '7 ngày' },
                  { key: '30d', label: '30 ngày' },
                  { key: 'month', label: 'Tháng này' },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => applyPreset(item.key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    preset === item.key
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportingFormat !== null || loading}
              onClick={() => void handleExport('pdf')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {exportingFormat === 'pdf' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
              ) : (
                <FileText className="h-3.5 w-3.5 text-rose-600" />
              )}
              PDF
            </button>
            <button
              type="button"
              disabled={exportingFormat !== null || loading}
              onClick={() => void handleExport('xlsx')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {exportingFormat === 'xlsx' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
              ) : (
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              )}
              Excel
            </button>
            <button
              type="button"
              disabled={exportingFormat !== null || loading}
              onClick={() => void handleExport('csv')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-600" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => void loadReport()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Lọc
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Từ ngày</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPreset('custom');
                setFromDate(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Đến ngày</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setPreset('custom');
                setToDate(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Bộ môn</label>
            <select
              value={sportId}
              onChange={(e) => setSportId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            >
              <option value="">Tất cả bộ môn</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Cơ sở</label>
            <select
              value={facilityId}
              onChange={(e) => setFacilityId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            >
              <option value="">Tất cả cơ sở</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Phòng tập</label>
            <input
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="VD: Studio A"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Trạng thái duyệt</label>
            <select
              value={approvalStatus}
              onChange={(e) => setApprovalStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            >
              <option value="">Tất cả</option>
              <option value="approved">Đã duyệt</option>
              <option value="pending">Chờ duyệt</option>
              <option value="rejected">Từ chối</option>
            </select>
          </div>
        </div>
      </div>

      {exportFeedback ? <AlertBanner variant={exportFeedback.variant} message={exportFeedback.message} /> : null}
      {errorMsg ? <AlertBanner variant="error" title="Lỗi tải báo cáo lớp học" message={errorMsg} /> : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Đang tổng hợp số liệu hiệu suất lớp học...
        </div>
      ) : !report ? null : (
        <>
          {/* Summary KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Tổng số lớp</p>
              <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">
                {formatInteger(report.totalClasses)} lớp
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {report.activeClasses} đang mở · {report.pendingClasses} chờ duyệt
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Tỷ lệ lấp đầy</p>
              <p className="mt-2 text-2xl font-black text-emerald-700 tabular-nums">
                {formatPercent(report.occupancyPercent)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatInteger(report.currentEnrolled)}/{formatInteger(report.capacity)} chỗ · {report.fullClassesCount} lớp đầy
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Hủy lớp & Từ chối</p>
              <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">
                {formatPercent(report.cancellationRatePercent)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {report.cancelledClasses} hủy · {report.rejectedClasses} từ chối ({formatPercent(report.proposalRejectionRatePercent)})
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Khung giờ cao điểm</p>
              <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">
                {report.peakHour ? report.peakHour.timeSlotLabel : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {report.peakHour
                  ? `${report.peakHour.activeClasses} lớp · lấp đầy ${formatPercent(report.peakHour.occupancyPercent)}`
                  : 'Chưa có dữ liệu giờ cao điểm'}
              </p>
            </div>
          </div>

          {/* Charts + Top Classes Ranking (matching ReportsTabClasses layout) */}
          <div className="grid gap-5 xl:grid-cols-3">
            <div className="space-y-5 xl:col-span-2">
              {/* By Sport Occupancy */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                      <BarChart3 className="h-4 w-4 text-emerald-600" />
                      Công suất lấp đầy theo bộ môn
                    </h3>
                    <p className="text-xs text-slate-500">Tỷ lệ học viên đăng ký trên tổng sức chứa từng môn.</p>
                  </div>
                </div>

                {bySport.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    Không có dữ liệu bộ môn trong khoảng thời gian đã chọn.
                  </p>
                ) : (
                  <div className="mt-5 space-y-3.5">
                    {bySport.map((item) => (
                      <div key={item.id ?? item.name} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">
                            {item.name} ({item.activeClasses} lớp)
                          </span>
                          <span className="font-semibold text-slate-600 tabular-nums">
                            {item.currentEnrolled}/{item.capacity} chỗ ·{' '}
                            <strong className="text-emerald-700">{formatPercent(item.occupancyPercent)}</strong>
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all ${
                              item.occupancyPercent >= 85 ? 'bg-emerald-600' : 'bg-slate-600'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(2, item.occupancyPercent))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Peak Hours Chart */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <Clock className="h-4 w-4 text-emerald-600" />
                  Phân bố khung giờ học (UTC+7)
                </h3>
                <p className="text-xs text-slate-500">Khung giờ cao điểm được đánh dấu màu xanh ngọc.</p>

                {peakHours.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">Chưa có lớp hoạt động theo giờ.</p>
                ) : (
                  <div className="mt-5 flex h-44 items-end gap-2 overflow-x-auto pb-2">
                    {peakHours.map((slot) => (
                      <div
                        key={slot.hour}
                        className="flex min-w-[52px] flex-1 flex-col items-center justify-end gap-1.5 h-full"
                      >
                        <span className="text-[10px] font-bold text-slate-600 tabular-nums">
                          {Math.round(slot.occupancyPercent)}%
                        </span>
                        <div className="flex w-full flex-1 items-end justify-center">
                          <div
                            title={`${slot.timeSlotLabel}: ${slot.currentEnrolled}/${slot.capacity} chỗ (${slot.activeClasses} lớp)`}
                            className={`w-full max-w-[36px] rounded-t-lg transition-all ${
                              slot.isPeak ? 'bg-emerald-500' : 'bg-slate-400/80'
                            }`}
                            style={{ height: `${Math.max(8, Math.min(100, slot.occupancyPercent))}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                          {slot.timeSlotLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Panel: Top Classes Fill Rate */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h3 className="text-base font-extrabold text-slate-900">Tỷ lệ lấp đầy từng lớp</h3>
              <p className="mt-0.5 text-xs text-slate-500">Hiển thị tối đa 8 lớp tiêu biểu trong kỳ lọc.</p>

              {topClasses.length === 0 ? (
                <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                  <AlertCircle className="h-7 w-7 text-slate-300" />
                  <p className="mt-2 text-xs font-medium text-slate-500">Chưa có lớp học nào trong kỳ.</p>
                </div>
              ) : (
                <div className="mt-4 space-y-3.5">
                  {topClasses.map((cls, idx) => (
                    <div key={cls.classId} className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900">
                            {idx + 1}. {cls.className}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {cls.coachName ?? 'Chưa phân công'} · {cls.sportName}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-bold text-slate-900 tabular-nums">
                          {cls.currentEnrolled}/{cls.capacity}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            cls.fillRatePercent >= 85 ? 'bg-emerald-600' : 'bg-slate-600'
                          }`}
                          style={{ width: `${Math.min(100, cls.fillRatePercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Facility & Room Utilization Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-extrabold text-slate-900">Công suất theo Cơ sở & Phòng tập</h3>
            </div>
            {byRoom.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-slate-500">Chưa có dữ liệu phòng tập.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Cơ sở</th>
                      <th className="px-4 py-3">Phòng tập</th>
                      <th className="px-4 py-3">Lớp mở / Chờ / Hủy</th>
                      <th className="px-4 py-3">Học viên / Sức chứa</th>
                      <th className="px-4 py-3">Tỷ lệ lấp đầy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {byRoom.map((row) => (
                      <tr key={`${row.facilityId ?? 'none'}-${row.room}`} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-900">{row.facilityName}</td>
                        <td className="px-4 py-3 text-slate-700">{row.room}</td>
                        <td className="px-4 py-3 text-slate-600 tabular-nums">
                          {row.activeClasses} / {row.pendingClasses} / {row.cancelledClasses}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">
                          {row.currentEnrolled}/{row.capacity}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${
                                  row.occupancyPercent >= 85 ? 'bg-emerald-600' : 'bg-slate-600'
                                }`}
                                style={{ width: `${Math.min(100, row.occupancyPercent)}%` }}
                              />
                            </div>
                            <span className="font-bold text-slate-800 tabular-nums">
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
          </div>
        </>
      )}
    </div>
  );
}
