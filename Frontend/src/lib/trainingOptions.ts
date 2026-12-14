export interface OptionDefinition {
  value: string;
  label: string;
}

export const TRAINING_GOAL_OPTIONS: readonly OptionDefinition[] = [
  { value: 'weight_loss', label: 'Giảm cân' },
  { value: 'muscle_gain', label: 'Tăng cơ' },
  { value: 'endurance', label: 'Tăng sức bền' },
  { value: 'flexibility', label: 'Dẻo dai & Phục hồi' },
  { value: 'general_fitness', label: 'Giữ dáng & Sức khỏe' },
  { value: 'competition', label: 'Thi đấu' },
] as const;

export const TRAINING_LEVEL_OPTIONS: readonly OptionDefinition[] = [
  { value: 'beginner', label: 'Cơ bản' },
  { value: 'intermediate', label: 'Trung cấp' },
  { value: 'advanced', label: 'Nâng cao' },
  { value: 'all_levels', label: 'Mọi trình độ' },
] as const;

export const ROOM_TYPE_OPTIONS: readonly OptionDefinition[] = [
  { value: 'general', label: 'Phòng tập đa năng' },
  { value: 'studio', label: 'Studio lớp nhóm' },
  { value: 'pool', label: 'Hồ bơi' },
  { value: 'court', label: 'Sân thi đấu' },
  { value: 'private', label: 'Phòng tập riêng (đặc thù)' },
] as const;

export const CLASS_TYPE_OPTIONS: readonly OptionDefinition[] = [
  { value: 'group', label: 'Lớp nhóm' },
  { value: 'private', label: 'Lớp riêng (đặc thù)' },
] as const;

export function normalizeOptionValue(
  raw: string | null | undefined,
  options: readonly OptionDefinition[],
): string {
  if (!raw) return '';
  const trimmed = raw.trim().toLowerCase();
  const byVal = options.find((o) => o.value === trimmed);
  if (byVal) return byVal.value;
  const byLabel = options.find((o) => o.label.toLowerCase() === trimmed);
  return byLabel ? byLabel.value : '';
}

export function getTrainingGoalLabel(value: string | null | undefined): string {
  if (!value) return 'Chưa thiết lập';
  const found = TRAINING_GOAL_OPTIONS.find(
    (o) => o.value === value.trim().toLowerCase() || o.label.toLowerCase() === value.trim().toLowerCase(),
  );
  return found ? found.label : value;
}

export function getTrainingLevelLabel(value: string | null | undefined): string {
  if (!value) return 'Chưa thiết lập';
  const found = TRAINING_LEVEL_OPTIONS.find(
    (o) => o.value === value.trim().toLowerCase() || o.label.toLowerCase() === value.trim().toLowerCase(),
  );
  return found ? found.label : value;
}

export function getRoomTypeLabel(value: string | null | undefined): string {
  if (!value) return 'Phòng tập đa năng';
  const found = ROOM_TYPE_OPTIONS.find((o) => o.value === value.trim().toLowerCase());
  return found ? found.label : value;
}

