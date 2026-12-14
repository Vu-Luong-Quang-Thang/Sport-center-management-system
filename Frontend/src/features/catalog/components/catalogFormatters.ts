import { ApiError } from '@/lib/apiClient';

const FALLBACK_COVERS = [
  '/images/sport-gym.jpg',
  '/images/sport-yoga.jpg',
  '/images/sport-court.jpg',
  '/images/sport-swim.jpg',
] as const;

export function resolveSportImage(name: string, imageUrl: string | null, index = 0): string {
  if (imageUrl && imageUrl.trim().length > 0) {
    return imageUrl.trim();
  }

  const lower = name.toLowerCase();
  if (lower.includes('yoga') || lower.includes('pilates')) return '/images/sport-yoga.jpg';
  if (lower.includes('swim') || lower.includes('bơi') || lower.includes('aqua')) return '/images/sport-swim.jpg';
  if (lower.includes('badminton') || lower.includes('cầu lông') || lower.includes('bóng') || lower.includes('court')) {
    return '/images/sport-court.jpg';
  }
  if (lower.includes('gym') || lower.includes('fitness') || lower.includes('boxing')) {
    return '/images/sport-gym.jpg';
  }

  return FALLBACK_COVERS[index % FALLBACK_COVERS.length];
}

export function formatVnd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || amount <= 0) {
    return 'Liên hệ';
  }

  return `${new Intl.NumberFormat('vi-VN').format(amount)}₫`;
}

export function formatPackageTypeLabel(packageType: string): string {
  switch (packageType.trim().toLowerCase()) {
    case 'single_sport':
      return 'Đơn bộ môn';
    case 'multi_sport':
      return 'Đa bộ môn';
    case 'all_access':
      return 'Toàn bộ hệ thống';
    case 'sport':
      return 'Gói bộ môn';
    case 'membership':
      return 'Hội viên';
    default:
      return packageType;
  }
}

export function getPackageTypeBadgeClass(packageType: string): string {
  switch (packageType.trim().toLowerCase()) {
    case 'all_access':
      return 'border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] text-[var(--scms-warn-text)]';
    case 'multi_sport':
      return 'border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] text-[var(--scms-info-text)]';
    case 'single_sport':
    case 'sport':
      return 'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-accent-text)]';
    default:
      return 'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)]';
  }
}

export function getPackageTypeTone(packageType: string): 'amber' | 'sky' | 'lime' | 'slate' {
  switch (packageType.trim().toLowerCase()) {
    case 'all_access':
      return 'amber';
    case 'multi_sport':
      return 'sky';
    case 'single_sport':
    case 'sport':
      return 'lime';
    default:
      return 'slate';
  }
}

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message;
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return fallback;
}
