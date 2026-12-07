import { isFutureIso } from '../utils/time';

const APPROVAL_BADGE_MAP: Record<string, { label: string; className: string }> = {
  approved: {
    label: 'Đã duyệt',
    className: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  pending: {
    label: 'Chờ duyệt',
    className: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  },
  rejected: {
    label: 'Từ chối',
    className: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  },
  withdrawn: {
    label: 'Đã thu hồi',
    className: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  },
};

const BOOKING_BADGE_MAP: Record<string, { label: string; className: string }> = {
  confirmed: {
    label: 'Đã xác nhận',
    className: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  waiting: {
    label: 'Danh sách chờ',
    className: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  },
  pending: {
    label: 'Đang chờ',
    className: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  },
};

export function ApprovalStatusBadge({ status }: { status: string }) {
  const key = status.trim().toLowerCase();
  const config = APPROVAL_BADGE_MAP[key] ?? {
    label: status,
    className: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  };

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${config.className}`}>
      {config.label}
    </span>
  );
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
    return (
      <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
        Ngừng kích hoạt
      </span>
    );
  }

  if (!status) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
        Đã hủy lớp
      </span>
    );
  }

  if (!isFutureIso(scheduleTime)) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
        Đã/Đang diễn ra
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
      Đang hoạt động
    </span>
  );
}

export function BookingStatusBadge({ status }: { status: string }) {
  const key = status.trim().toLowerCase();
  const config = BOOKING_BADGE_MAP[key] ?? {
    label: status,
    className: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  };

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${config.className}`}>
      {config.label}
    </span>
  );
}
