import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { classBookingReportApi } from '../api/classBookingReportApi';
import type { BookingReportSummary } from '../types/classBookingReport';
import {
  formatDateTimeVn,
  formatInteger,
  formatPercent,
  getReportErrorMessage,
  getVietnamTodayIso,
  shiftIsoDate,
} from './reportFormatters';

interface BookingReportSectionProps {
  refreshKey?: number;
}

export function BookingReportSection({ refreshKey = 0 }: BookingReportSectionProps) {
  const todayIso = useMemo(() => getVietnamTodayIso(), []);
  const [fromDate, setFromDate] = useState(() => shiftIsoDate(todayIso, -29));
  const [toDate, setToDate] = useState(() => todayIso);

  const [report, setReport] = useState<BookingReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<{
    variant: 'error' | 'success';
    message: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);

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
      const data = await classBookingReportApi.getBookingReport(
        { from: fromDate, to: toDate },
        controller.signal,
      );
      if (!controller.signal.aborted) {
        setReport(data);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setReport(null);
        setErrorMsg(getReportErrorMessage(error, 'Không thể tải báo cáo đặt lớp & đối soát.'));
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    void loadReport();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadReport, refreshKey]);

  const handleExportCsv = async () => {
    if (fromDate > toDate) {
      setExportFeedback({ variant: 'error', message: 'Ngày bắt đầu không được lớn hơn ngày kết thúc.' });
      return;
    }
    setExporting(true);
    setExportFeedback(null);
    try {
      const fileName = await classBookingReportApi.downloadBookingReportCsv({
        from: fromDate,
        to: toDate,
      });
      setExportFeedback({ variant: 'success', message: `Đã xuất file đối soát đặt lớp (${fileName}).` });
    } catch (error) {
      setExportFeedback({
        variant: 'error',
        message: getReportErrorMessage(error, 'Không thể xuất file CSV đối soát đặt lớp.'),
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Từ ngày</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Đến ngày</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadReport()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Đối soát lại
          </button>
        </div>

        <button
          type="button"
          disabled={exporting || loading}
          onClick={() => void handleExportCsv()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {exporting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
          ) : (
            <Download className="h-3.5 w-3.5 text-emerald-600" />
          )}
          Xuất CSV đặt lớp
        </button>
      </div>

      {exportFeedback ? <AlertBanner variant={exportFeedback.variant} message={exportFeedback.message} /> : null}
      {errorMsg ? <AlertBanner variant="error" title="Lỗi đối soát đặt lớp" message={errorMsg} /> : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Đang kiểm tra 6 trạng thái đặt chỗ và đối soát sĩ số...
        </div>
      ) : !report ? null : (
        <>
          <AlertBanner
            variant={report.discrepancyClassesCount > 0 ? 'error' : 'success'}
            title={
              report.discrepancyClassesCount > 0
                ? `Phát hiện ${report.discrepancyClassesCount} lớp lệch sĩ số`
                : 'Dữ liệu sĩ số khớp hoàn toàn'
            }
            message={
              report.discrepancyClassesCount > 0
                ? 'Số chỗ đang giữ (Pending + Confirmed) khác với currentEnrolled được ghi nhận trên lớp học.'
                : 'Toàn bộ lớp học trong kỳ đều khớp giữa currentEnrolled và tổng booking chiếm chỗ.'
            }
          />

          {/* Summary KPI */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Tổng lượt đặt lớp</p>
              <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">
                {formatInteger(report.total)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Đang giữ chỗ: {formatInteger(report.occupyingSeats)} lượt
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Đã xác nhận</p>
              <p className="mt-2 text-2xl font-black text-emerald-700 tabular-nums">
                {formatInteger(report.confirmed)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Chờ xác nhận: {formatInteger(report.pending)} · Chờ chỗ: {formatInteger(report.waiting)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Tỷ lệ hủy</p>
              <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">
                {formatPercent(report.cancellationRatePercent)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Hội viên hủy: {report.cancelled} · Từ chối: {report.rejected} · Hủy lớp: {report.classCancelled}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Sai lệch đối soát</p>
              <p
                className={`mt-2 text-2xl font-black tabular-nums ${
                  report.discrepancyClassesCount > 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {formatInteger(report.discrepancyClassesCount)} lớp
              </p>
              <p className="mt-1 text-xs text-slate-500">Trên {report.reconciliation.length} lớp trong kỳ</p>
            </div>
          </div>

          {/* 6-Status Chips */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Chờ duyệt (Pending)', value: report.pending, tone: 'bg-sky-50 text-sky-800 border-sky-200' },
              { label: 'Đã xác nhận', value: report.confirmed, tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
              { label: 'Danh sách chờ', value: report.waiting, tone: 'bg-amber-50 text-amber-800 border-amber-200' },
              { label: 'Khách hủy', value: report.cancelled, tone: 'bg-slate-50 text-slate-700 border-slate-200' },
              { label: 'Từ chối', value: report.rejected, tone: 'bg-rose-50 text-rose-800 border-rose-200' },
              { label: 'Hủy do hủy lớp', value: report.classCancelled, tone: 'bg-slate-100 text-slate-700 border-slate-200' },
            ].map((item) => (
              <div key={item.label} className={`rounded-xl border p-3.5 ${item.tone}`}>
                <p className="text-[11px] font-semibold">{item.label}</p>
                <p className="mt-1 text-xl font-black tabular-nums">{formatInteger(item.value)}</p>
              </div>
            ))}
          </div>

          {/* Reconciliation Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-6 py-4">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Bảng đối soát sĩ số theo lớp
              </h3>
            </div>
            {report.reconciliation.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-slate-500">
                Không có lớp học nào có dữ liệu đặt chỗ trong khoảng thời gian đã chọn.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Lớp học</th>
                      <th className="px-4 py-3">Lịch học (UTC+7)</th>
                      <th className="px-4 py-3">Sức chứa</th>
                      <th className="px-4 py-3">Ghi nhận trên lớp</th>
                      <th className="px-4 py-3">Booking chiếm chỗ</th>
                      <th className="px-4 py-3">Chờ / Hủy</th>
                      <th className="px-4 py-3">Kết quả</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {report.reconciliation.map((item) => (
                      <tr key={item.classId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-slate-900">{item.className}</td>
                        <td className="px-4 py-3 text-slate-600 tabular-nums">
                          {formatDateTimeVn(item.scheduleTimeUtc)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800 tabular-nums">
                          {item.capacity}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 tabular-nums">
                          {item.recordedEnrolled}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 tabular-nums">
                          {item.occupyingBookings}
                        </td>
                        <td className="px-4 py-3 text-slate-600 tabular-nums">
                          {item.waitingBookings} chờ · {item.cancelledBookings} hủy
                        </td>
                        <td className="px-4 py-3">
                          {item.hasDiscrepancy ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700 ring-1 ring-rose-200">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Lệch sĩ số
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-200">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Khớp
                            </span>
                          )}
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
