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
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case 'multi_sport':
      return 'border-sky-200 bg-sky-50 text-sky-800';
    case 'single_sport':
    case 'sport':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    default:
      return 'border-slate-200 bg-slate-100 text-slate-700';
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
