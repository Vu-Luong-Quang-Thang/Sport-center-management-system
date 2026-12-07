import { useState } from 'react';
import { Check, Eye, Loader2, RefreshCw, X } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type { ClassItem } from '../types/scheduling';
import { formatCenterDate, formatCenterTime } from '../utils/time';
import { ReasonOrConfirmModal } from './ReasonOrConfirmModal';
import { ApprovalStatusBadge } from './StatusBadges';

interface PendingProposalsPanelProps {
  proposals: ClassItem[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSelectDetail: (classId: string) => void;
  onActionSuccess: (message: string) => void;
}

export function PendingProposalsPanel({
  proposals,
  loading,
  onRefresh,
  onSelectDetail,
  onActionSuccess,
}: PendingProposalsPanelProps) {
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rowErrorById, setRowErrorById] = useState<Record<string, string>>({});
  const [rejectTarget, setRejectTarget] = useState<ClassItem | null>(null);
  const [rejectSubmitting, setRejectSubmitting] = useState(false);
  const [rejectError, setRejectError] = useState<string | null>(null);

  const handleApprove = async (item: ClassItem) => {
    setApprovingId(item.id);
    setRowErrorById((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    try {
      const res = await schedulingApi.approveClass(item.id);
      onActionSuccess(`${res.message} ("${item.className}")`);
      await onRefresh();
    } catch (err: unknown) {
      const message = err instanceof ApiError ? err.message : 'Không thể phê duyệt đề xuất.';
      setRowErrorById((prev) => ({ ...prev, [item.id]: message }));
    } finally {
      setApprovingId(null);
    }
  };

  const handleConfirmReject = async (reason?: string) => {
    if (!rejectTarget) return;
    setRejectSubmitting(true);
    setRejectError(null);

    try {
      const res = await schedulingApi.rejectClass(rejectTarget.id, { reason: reason ?? '' });
      const targetName = rejectTarget.className;
      setRejectTarget(null);
      onActionSuccess(`${res.message} ("${targetName}")`);
      await onRefresh();
    } catch (err: unknown) {
      setRejectError(err instanceof ApiError ? err.message : 'Không thể từ chối đề xuất.');
    } finally {
      setRejectSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Hàng đợi duyệt đề xuất mở lớp ({proposals.length})
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Khi phê duyệt, hệ thống tự kiểm tra lại xung đột HLV/phòng và khóa transaction PostgreSQL để chống trùng lịch đồng thời.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onRefresh()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Tải lại
        </button>
      </div>

      {loading && proposals.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Đang tải danh sách đề xuất chờ duyệt...
        </div>
      ) : proposals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
          Hiện không có đề xuất mở lớp nào đang chờ duyệt.
        </div>
      ) : (
        <div className="space-y-3">
          {proposals.map((item) => {
            const conflictError = rowErrorById[item.id];
            const isApproving = approvingId === item.id;

            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 transition-colors hover:bg-white"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{item.className}</h3>
                      <ApprovalStatusBadge status={item.approvalStatus} />
                      {item.level ? (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {item.level}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">{item.coachName ?? 'HLV'}</span> ·{' '}
                      {item.sportName ?? 'Bộ môn'} · {item.facilityName ?? 'Cơ sở'}
                      {item.room ? ` (${item.room})` : ''}
                    </p>
                    <p className="text-xs text-slate-500">
                      Lịch học:{' '}
                      <span className="font-semibold text-slate-800">
                        {formatCenterDate(item.scheduleTime)} · {formatCenterTime(item.scheduleTime)}–
                        {formatCenterTime(item.endsAt)}
                      </span>{' '}
                      · Sĩ số: {item.capacity} chỗ
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectDetail(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Chi tiết
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRejectError(null);
                        setRejectTarget(item);
                      }}
                      disabled={isApproving}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Từ chối
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleApprove(item)}
                      disabled={isApproving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {isApproving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      Phê duyệt
                    </button>
                  </div>
                </div>

                {conflictError ? (
                  <div className="mt-3">
                    <AlertBanner
                      variant="error"
                      title="Xung đột / Không thể phê duyệt"
                      message={conflictError}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <ReasonOrConfirmModal
        open={rejectTarget !== null}
        title="Từ chối đề xuất mở lớp"
        description={
          rejectTarget
            ? `Nhập lý do từ chối lớp "${rejectTarget.className}" (${formatCenterDate(rejectTarget.scheduleTime)} ${formatCenterTime(rejectTarget.scheduleTime)}). Hệ thống sẽ gửi thông báo kèm lý do cho HLV.`
            : ''
        }
        confirmLabel="Xác nhận từ chối"
        confirmTone="danger"
        requireReason
        reasonLabel="Lý do từ chối"
        reasonPlaceholder="VD: Phòng tập đã trùng lịch lớp khác trong khung giờ này..."
        submitting={rejectSubmitting}
        error={rejectError}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleConfirmReject}
      />
    </div>
  );
}
