import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Eye, RefreshCw, Trash2 } from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  SectionCard,
  SkeletonCard,
} from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type { ClassItem } from '../types/scheduling';
import { getClassLevelLabel, getClassTypeLabel } from '../utils/levels';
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
    <SectionCard
      title="Lớp phụ trách & Đề xuất của tôi"
      subtitle="Theo dõi trạng thái phê duyệt, xem danh sách học viên lớp bạn dạy và thu hồi đề xuất khi còn ở trạng thái chờ duyệt."
      actions={
        <>
          <div className="inline-flex rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-1">
            {STATUS_FILTERS.map((opt) => (
              <button
                key={opt.value || 'all'}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`rounded-[var(--scms-radius-btn)] px-3 py-1 text-xs transition-all ${
                  statusFilter === opt.value
                    ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                    : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface)] hover:text-[var(--scms-text)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadProposals()}
            disabled={loading}
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
          >
            Tải lại
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <AlertBanner variant="error" message={error} /> : null}

        {loading ? (
          <SkeletonCard lines={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Không có lớp học hoặc đề xuất phù hợp"
            description="Thử chuyển sang bộ lọc trạng thái khác hoặc gửi đề xuất mở lớp mới."
          />
        ) : (
          <div className="scms-table-wrap">
            <table className="scms-table">
              <thead>
                <tr>
                  <th className="scms-th">Lớp học</th>
                  <th className="scms-th">Bộ môn & Cơ sở</th>
                  <th className="scms-th">Thời gian (UTC+7)</th>
                  <th className="scms-th">Sĩ số</th>
                  <th className="scms-th">Trạng thái</th>
                  <th className="scms-th text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const isPending = item.approvalStatus.toLowerCase() === 'pending';

                  return (
                    <tr key={item.id} className="scms-tr">
                      <td className="scms-td">
                        <p className="font-bold text-[var(--scms-text)]">{item.className}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--scms-text-muted)]">
                          {item.room ?? 'Chưa gán phòng'} · {getClassLevelLabel(item.level)} · {getClassTypeLabel(item.classType)}
                        </p>
                      </td>
                      <td className="scms-td">
                        <p className="font-semibold text-[var(--scms-text)]">{item.sportName ?? '—'}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--scms-text-muted)]">
                          {item.facilityName ?? '—'}
                        </p>
                      </td>
                      <td className="scms-td whitespace-nowrap">
                        <p className="font-semibold text-[var(--scms-text)]">
                          {formatCenterDate(item.scheduleTime)}
                        </p>
                        <span className="mt-1 inline-flex rounded-[var(--scms-radius-btn)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--scms-accent-text)]">
                          {formatCenterTime(item.scheduleTime)}–{formatCenterTime(item.endsAt)}
                        </span>
                      </td>
                      <td className="scms-td font-mono font-bold tabular-nums text-[var(--scms-text)]">
                        {item.currentEnrolled}/{item.capacity}
                      </td>
                      <td className="scms-td">
                        <div className="flex flex-wrap gap-1.5">
                          <ApprovalStatusBadge status={item.approvalStatus} />
                          <ClassLifecycleBadge
                            status={item.status}
                            approvalStatus={item.approvalStatus}
                            scheduleTime={item.scheduleTime}
                          />
                        </div>
                      </td>
                      <td className="scms-td text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onSelectDetail(item.id)}
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                          >
                            Chi tiết
                          </Button>
                          {isPending ? (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                setWithdrawError(null);
                                setWithdrawTarget(item);
                              }}
                              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                            >
                              Thu hồi
                            </Button>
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
      </div>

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
    </SectionCard>
  );
}
