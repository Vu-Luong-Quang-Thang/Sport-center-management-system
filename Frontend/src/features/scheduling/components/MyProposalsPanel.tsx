import { useCallback, useEffect, useState } from 'react';
import { Eye, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type { ClassItem } from '../types/scheduling';
import { formatCenterDate, formatCenterTime } from '../utils/time';
import { ReasonOrConfirmModal } from './ReasonOrConfirmModal';
import { ApprovalStatusBadge, ClassLifecycleBadge } from './StatusBadges';

interface MyProposalsPanelProps {
  refreshSignal: number;
  onSelectDetail: (classId: string) => void;
  onActionSuccess: (message: string) => void;
}

const STATUS_FILTERS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'approved', label: 'Đã duyệt' },
  { value: 'rejected', label: 'Từ chối' },
];

export function MyProposalsPanel({
  refreshSignal,
  onSelectDetail,
  onActionSuccess,
}: MyProposalsPanelProps) {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [items, setItems] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [withdrawTarget, setWithdrawTarget] = useState<ClassItem | null>(null);
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const loadProposals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await schedulingApi.getMyProposals(statusFilter || undefined);
      setItems(data);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Không thể tải danh sách lớp/đề xuất của bạn.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadProposals();
  }, [loadProposals, refreshSignal]);

  const handleConfirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawSubmitting(true);
    setWithdrawError(null);

    try {
      const res = await schedulingApi.withdrawProposal(withdrawTarget.id);
      const targetName = withdrawTarget.className;
      setWithdrawTarget(null);
      onActionSuccess(`${res.message} ("${targetName}")`);
      await loadProposals();
    } catch (err: unknown) {
      setWithdrawError(err instanceof ApiError ? err.message : 'Không thể thu hồi đề xuất.');
    } finally {
      setWithdrawSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Lớp phụ trách & Đề xuất của tôi</h2>
          <p className="mt-1 text-xs text-slate-600">
            Theo dõi trạng thái phê duyệt, xem danh sách học viên lớp bạn dạy và thu hồi đề xuất khi còn ở trạng thái chờ duyệt.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {STATUS_FILTERS.map((opt) => (
              <button
                key={opt.value || 'all'}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  statusFilter === opt.value
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadProposals()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Tải lại
          </button>
        </div>
      </div>

      {error ? <AlertBanner variant="error" message={error} /> : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Đang tải danh sách lớp của bạn...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
          Không có lớp học hoặc đề xuất nào phù hợp bộ lọc hiện tại.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Lớp học</th>
                <th className="px-4 py-3">Bộ môn & Cơ sở</th>
                <th className="px-4 py-3">Thời gian (UTC+7)</th>
                <th className="px-4 py-3">Sĩ số</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {items.map((item) => {
                const isPending = item.approvalStatus.toLowerCase() === 'pending';

                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{item.className}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.room ?? 'Chưa gán phòng'} · {item.level ?? 'Tất cả trình độ'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{item.sportName ?? '—'}</p>
                      <p className="text-[11px] text-slate-500">{item.facilityName ?? '—'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{formatCenterDate(item.scheduleTime)}</p>
                      <p className="font-mono text-[11px] text-slate-600">
                        {formatCenterTime(item.scheduleTime)}–{formatCenterTime(item.endsAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                      {item.currentEnrolled}/{item.capacity}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <ApprovalStatusBadge status={item.approvalStatus} />
                        <ClassLifecycleBadge
                          status={item.status}
                          approvalStatus={item.approvalStatus}
                          scheduleTime={item.scheduleTime}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectDetail(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Chi tiết
                        </button>
                        {isPending ? (
                          <button
                            type="button"
                            onClick={() => {
                              setWithdrawError(null);
                              setWithdrawTarget(item);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Thu hồi
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ReasonOrConfirmModal
        open={withdrawTarget !== null}
        title="Thu hồi đề xuất mở lớp"
        description={
          withdrawTarget
            ? `Bạn chắc chắn muốn thu hồi và xóa đề xuất "${withdrawTarget.className}" (${formatCenterDate(withdrawTarget.scheduleTime)} ${formatCenterTime(withdrawTarget.scheduleTime)})?`
            : ''
        }
        confirmLabel="Thu hồi đề xuất"
        confirmTone="danger"
        submitting={withdrawSubmitting}
        error={withdrawError}
        onClose={() => setWithdrawTarget(null)}
        onConfirm={handleConfirmWithdraw}
      />
    </div>
  );
}
