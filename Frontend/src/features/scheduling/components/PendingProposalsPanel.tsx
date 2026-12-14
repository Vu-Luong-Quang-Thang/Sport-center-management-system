import { useState } from 'react';
import { Calendar, Check, CheckSquare, Clock, Eye, MapPin, RefreshCw, Users, X } from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  SectionCard,
  SkeletonCard,
  StatusBadge,
} from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type { ClassItem } from '../types/scheduling';
import { getClassLevelLabel, getClassTypeLabel } from '../utils/levels';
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
    <SectionCard
      title={`Hàng đợi duyệt đề xuất mở lớp (${proposals.length})`}
      subtitle="Khi phê duyệt, hệ thống tự động kiểm tra lại lịch huấn luyện viên và phòng tập để tránh trùng giờ."
      actions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void onRefresh()}
          disabled={loading}
          leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
        >
          Tải lại
        </Button>
      }
    >
      {loading && proposals.length === 0 ? (
        <div className="space-y-3">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </div>
      ) : proposals.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="Không có đề xuất mở lớp nào đang chờ duyệt"
          description="Mọi đề xuất mở lớp từ đội ngũ huấn luyện viên đã được xử lý."
        />
      ) : (
        <div className="space-y-3">
          {proposals.map((item) => {
            const conflictError = rowErrorById[item.id];
            const isApproving = approvingId === item.id;

            return (
              <div
                key={item.id}
                className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4 transition-all hover:border-[var(--scms-accent-border)] hover:bg-[var(--scms-surface-hover)]"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[var(--scms-text)]">{item.className}</h3>
                      <ApprovalStatusBadge status={item.approvalStatus} />
                      <StatusBadge label={getClassLevelLabel(item.level)} tone="violet" dot={false} />
                      {item.classType?.toLowerCase() === 'private' ? (
                        <StatusBadge label={getClassTypeLabel(item.classType)} tone="sky" dot={false} />
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--scms-text-muted)]">
                      <span className="inline-flex items-center gap-1.5 text-[var(--scms-text-secondary)]">
                        <Users className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
                        <strong className="font-semibold text-[var(--scms-text)]">
                          {item.coachName ?? 'HLV'}
                        </strong>{' '}
                        · {item.sportName ?? 'Bộ môn'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[var(--scms-info-text)]" />
                        {item.facilityName ?? 'Cơ sở'}
                        {item.room ? ` (${item.room})` : ''}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface)] px-2.5 py-1 font-medium text-[var(--scms-text)]">
                        <Calendar className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
                        {formatCenterDate(item.scheduleTime)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-[var(--scms-radius-btn)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2.5 py-1 font-mono font-semibold text-[var(--scms-accent-text)]">
                        <Clock className="h-3.5 w-3.5" />
                        {formatCenterTime(item.scheduleTime)}–{formatCenterTime(item.endsAt)}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-[var(--scms-text-muted)]">
                        Sĩ số: <strong className="text-[var(--scms-text)]">{item.capacity}</strong> chỗ
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onSelectDetail(item.id)}
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                    >
                      Chi tiết
                    </Button>

                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setRejectError(null);
                        setRejectTarget(item);
                      }}
                      disabled={isApproving}
                      leftIcon={<X className="h-3.5 w-3.5" />}
                    >
                      Từ chối
                    </Button>

                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void handleApprove(item)}
                      loading={isApproving}
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                    >
                      Phê duyệt
                    </Button>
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
    </SectionCard>
  );
}
