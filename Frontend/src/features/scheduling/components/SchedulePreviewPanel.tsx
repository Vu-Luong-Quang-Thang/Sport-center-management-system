import { AlertTriangle, CheckCircle2, Eye, XCircle } from 'lucide-react';
import { SectionCard } from '@/components/ui';
import type { SchedulePreviewResult } from '../types/scheduling';
import { formatCenterDate, formatCenterTime, formatDateOnlyDisplay } from '../utils/time';

interface SchedulePreviewPanelProps {
  previewResult: SchedulePreviewResult | null;
}

export function SchedulePreviewPanel({ previewResult }: SchedulePreviewPanelProps) {
  const conflicts = previewResult?.conflicts ?? [];
  const hasConflicts = Boolean(previewResult?.hasConflicts && conflicts.length > 0);

  return (
    <SectionCard
      className="lg:col-span-5"
      title="Kết quả xem trước & Kiểm tra trùng lịch"
      subtitle="Kiểm tra khung giờ 06:00–22:00 và đối chiếu toàn bộ danh sách buổi sinh ra với lịch phòng & HLV trong hệ thống."
    >
      {!previewResult ? (
        <div className="rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] px-5 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text-muted)]">
            <Eye className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-[var(--scms-text)]">Chưa chạy xem trước lịch</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--scms-text-muted)]">
            Chọn cơ sở, phòng, HLV, cấu hình ngày/giờ và bấm{' '}
            <strong className="text-[var(--scms-accent-text)]">Xem trước & Kiểm tra trùng</strong> để rà soát toàn bộ các buổi trước khi lưu.
          </p>
        </div>
      ) : !previewResult.isValid ? (
        <div className="space-y-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--scms-danger-text)]">
            <XCircle className="h-4 w-4 shrink-0 text-[var(--scms-danger)]" />
            Lịch không hợp lệ
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--scms-danger-text)]">
            {previewResult.errors.map((errMsg) => (
              <li key={errMsg}>{errMsg}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5 rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] p-3.5">
            <div>
              <p className="text-[11px] font-semibold text-[var(--scms-accent-text)]">Tổng số buổi</p>
              <p className="font-display mt-1 flex items-center gap-1 text-xl font-extrabold tabular-nums text-[var(--scms-text)]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--scms-accent-text)]" />
                {previewResult.totalSessions}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[var(--scms-accent-text)]">Ngày kết thúc</p>
              <p className="mt-1.5 text-xs font-bold tabular-nums text-[var(--scms-text)]">
                {formatDateOnlyDisplay(previewResult.calculatedEndDate)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[var(--scms-accent-text)]">Trạng thái trùng</p>
              <p
                className={`mt-1.5 text-xs font-extrabold tabular-nums ${
                  hasConflicts ? 'text-[var(--scms-danger-text)]' : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {hasConflicts ? `${conflicts.length} xung đột` : 'Không trùng lịch'}
              </p>
            </div>
          </div>

          {hasConflicts ? (
            <div className="space-y-2 rounded-[var(--scms-radius-card)] border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--scms-danger-text)]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--scms-danger)]" />
                Phát hiện {conflicts.length} thời điểm trùng lịch phòng tập / HLV
              </div>
              <ul className="max-h-40 space-y-1 overflow-y-auto pl-4 text-[11px] text-[var(--scms-danger-text)] list-disc">
                {conflicts.map((conflict, idx) => (
                  <li key={`${conflict.sessionNumber}-${conflict.conflictingClassId}-${idx}`}>
                    {conflict.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="scms-table-wrap max-h-96 overflow-y-auto">
            <table className="scms-table">
              <thead>
                <tr>
                  <th className="scms-th">Buổi</th>
                  <th className="scms-th">Ngày (UTC+7)</th>
                  <th className="scms-th">Khung giờ</th>
                  <th className="scms-th">Kiểm tra</th>
                </tr>
              </thead>
              <tbody>
                {previewResult.sessions.map((session) => {
                  const sessionConflicts = session.conflicts ?? [];
                  const isConflict = Boolean(session.hasConflict || sessionConflicts.length > 0);
                  return (
                    <tr
                      key={session.sessionNumber}
                      className={`scms-tr ${isConflict ? 'bg-rose-500/5' : ''}`}
                    >
                      <td className="scms-td font-mono text-xs font-semibold text-[var(--scms-text-muted)]">
                        #{session.sessionNumber}
                      </td>
                      <td className="scms-td text-xs font-semibold text-[var(--scms-text)]">
                        {formatCenterDate(session.startAt)}
                        {isConflict ? (
                          <div className="mt-1 space-y-0.5 text-[11px] font-medium text-[var(--scms-danger-text)]">
                            {sessionConflicts.map((c, idx) => (
                              <p key={`${c.conflictingClassId}-${idx}`}>
                                · Trùng {c.conflictType === 'coach' ? 'HLV' : c.conflictType === 'room' ? 'phòng' : 'phòng & HLV'}:{' '}
                                <strong>{c.conflictingClassName}</strong>
                              </p>
                            ))}
                          </div>
                        ) : null}
                      </td>
                      <td className="scms-td whitespace-nowrap">
                        <span className="inline-flex rounded-[var(--scms-radius-btn)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--scms-accent-text)]">
                          {formatCenterTime(session.startAt)} – {formatCenterTime(session.endAt)}
                        </span>
                      </td>
                      <td className="scms-td whitespace-nowrap">
                        {isConflict ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--scms-danger-text)]">
                            <XCircle className="h-3 w-3" />
                            Trùng lịch
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Hợp lệ
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
