import { ApiError } from '@/lib/apiClient';

const vndFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('vi-VN');

export function formatVndExact(amount: number): string {
  return `${vndFormatter.format(Math.round(amount))}₫`;
}

export function formatCompactVnd(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(1).replace('.', ',')} tỷ`;
  }
  if (abs >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace('.', ',')} tr`;
  }
  if (abs >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${Math.round(amount)}`;
}

export function formatInteger(value: number): string {
  return numberFormatter.format(value);
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1).replace('.', ',')}%`;
}

export function formatGrowthBadge(growthPercent: number | null): {
  label: string;
  tone: 'positive' | 'negative' | 'neutral';
} {
  if (growthPercent === null) {
    return { label: 'Kỳ mới', tone: 'positive' };
  }
  if (growthPercent > 0) {
    return { label: `+${formatPercent(growthPercent)}`, tone: 'positive' };
  }
  if (growthPercent < 0) {
    return { label: formatPercent(growthPercent), tone: 'negative' };
  }
  return { label: '0,0%', tone: 'neutral' };
}

export function formatDateVn(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeVn(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getVietnamTodayIso(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  utc.setUTCDate(utc.getUTCDate() + deltaDays);
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getMonthStartIso(todayIso: string): string {
  const [y, m] = todayIso.split('-');
  return `${y}-${m}-01`;
}

export function getYearStartIso(todayIso: string): string {
  const [y] = todayIso.split('-');
  return `${y}-01-01`;
}

export function formatPackageTypeLabel(packageType: string): string {
  switch (packageType.trim().toLowerCase()) {
    case 'single_sport':
      return 'Đơn bộ môn';
    case 'multi_sport':
      return 'Đa bộ môn';
    case 'all_access':
      return 'Toàn hệ thống';
    case 'sport':
      return 'Gói bộ môn';
    case 'membership':
      return 'Hội viên';
    default:
      return 'Khác';
  }
}

export function getSubscriptionStatusBarColor(status: string): string {
  switch (status.trim().toLowerCase()) {
    case 'active':
      return 'bg-[#84cc16]';
    case 'pending':
      return 'bg-[#f59e0b]';
    case 'expired':
      return 'bg-[#64748b]';
    case 'suspended':
      return 'bg-[#f97316]';
    case 'cancelled':
      return 'bg-[#dc2626]';
    default:
      return 'bg-[var(--scms-border-strong)]';
  }
}

export function getReportErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}
