import { ApiError } from '@/lib/apiClient';
import type {
  CatalogOptionItem,
  ClassTypeValue,
  ScheduleConflictDetail,
  ScheduleEndMode,
} from '../types/scheduling';

export const CLASS_LEVEL_OPTIONS: ReadonlyArray<CatalogOptionItem> = [
  { value: 'beginner', label: 'Cơ bản' },
  { value: 'intermediate', label: 'Trung cấp' },
  { value: 'advanced', label: 'Nâng cao' },
  { value: 'all_levels', label: 'Mọi trình độ' },
];

export const CLASS_TYPE_OPTIONS: ReadonlyArray<{ value: ClassTypeValue; label: string }> = [
  { value: 'group', label: 'Lớp nhóm' },
  { value: 'private', label: 'Lớp riêng (1-1 / đặc thù)' },
];

export const SCHEDULE_END_MODE_OPTIONS: ReadonlyArray<{ value: ScheduleEndMode; label: string }> = [
  { value: 'BY_WEEKS', label: 'Theo số tuần' },
  { value: 'BY_END_DATE', label: 'Theo ngày kết thúc' },
  { value: 'BY_SESSIONS', label: 'Theo tổng số buổi' },
];

export function normalizeClassLevelValue(level: string | null | undefined): string {
  const raw = level?.trim().toLowerCase() ?? '';
  switch (raw) {
    case 'beginner':
    case 'cơ bản':
      return 'beginner';
    case 'intermediate':
    case 'trung cấp':
      return 'intermediate';
    case 'advanced':
    case 'nâng cao':
      return 'advanced';
    case 'all_levels':
    case 'all levels':
    case 'mọi trình độ':
      return 'all_levels';
    default:
      return raw;
  }
}

export function getClassLevelLabel(level: string | null | undefined): string {
  const canonical = normalizeClassLevelValue(level);
  const found = CLASS_LEVEL_OPTIONS.find((opt) => opt.value === canonical);
  return found?.label ?? (level?.trim() || 'Mọi trình độ');
}

export function getClassTypeLabel(classType: string | null | undefined): string {
  const normalized = classType?.trim().toLowerCase();
  if (normalized === 'private') {
    return 'Lớp riêng (1-1 / đặc thù)';
  }
  return 'Lớp nhóm';
}

export function getRoomTypeLabel(roomType: string | null | undefined): string {
  switch (roomType?.trim().toLowerCase()) {
    case 'studio':
      return 'Studio';
    case 'pool':
      return 'Hồ bơi';
    case 'court':
      return 'Sân thi đấu';
    case 'private':
      return 'Phòng riêng 1-1';
    default:
      return 'Phòng đa năng';
  }
}

export function extractScheduleConflicts(err: unknown): ScheduleConflictDetail[] {
  if (!(err instanceof ApiError)) {
    return [];
  }
  const raw = err.problem?.conflicts;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(
    (item): item is ScheduleConflictDetail =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as ScheduleConflictDetail).message === 'string',
  );
}
