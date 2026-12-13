import { StatusBadge, type StatusTone } from '@/components/ui';
import { isFutureIso } from '../utils/time';

const APPROVAL_BADGE_MAP: Record<string, { label: string; tone: StatusTone }> = {
  approved: { label: 'Đã duyệt', tone: 'lime' },
  pending: { label: 'Chờ duyệt', tone: 'amber' },
  rejected: { label: 'Từ chối', tone: 'rose' },
  withdrawn: { label: 'Đã thu hồi', tone: 'slate' },
};

const BOOKING_BADGE_MAP: Record<string, { label: string; tone: StatusTone }> = {
  confirmed: { label: 'Đã xác nhận', tone: 'lime' },
  waiting: { label: 'Danh sách chờ', tone: 'amber' },
  pending: { label: 'Đang chờ', tone: 'sky' },
};

export function ApprovalStatusBadge({ status }: { status: string }) {
  const key = status.trim().toLowerCase();
  const config = APPROVAL_BADGE_MAP[key] ?? { label: status, tone: 'slate' as StatusTone };

  return <StatusBadge label={config.label} tone={config.tone} />;
}

export function ClassLifecycleBadge({
  status,
  approvalStatus,
  scheduleTime,
}: {
  status: boolean;
  approvalStatus: string;
  scheduleTime: string;
}) {
  const normalizedApproval = approvalStatus.trim().toLowerCase();
  if (!status && normalizedApproval === 'rejected') {
    return <StatusBadge label="Ngừng kích hoạt" tone="rose" />;
  }

  if (!status) {
    return <StatusBadge label="Đã hủy lớp" tone="slate" />;
  }

  if (!isFutureIso(scheduleTime)) {
    return <StatusBadge label="Đã/Đang diễn ra" tone="slate" />;
  }

  return <StatusBadge label="Đang hoạt động" tone="sky" />;
}

export function BookingStatusBadge({ status }: { status: string }) {
  const key = status.trim().toLowerCase();
  const config = BOOKING_BADGE_MAP[key] ?? { label: status, tone: 'slate' as StatusTone };

  return <StatusBadge label={config.label} tone={config.tone} />;
}
