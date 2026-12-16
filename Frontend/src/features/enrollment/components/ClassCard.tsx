import { CalendarDays, Clock3, Dumbbell, MapPin, UserCheck, UserRound } from 'lucide-react';
import { Button, StatusBadge } from '@/components/ui';
import type { AvailableClass } from '../types/booking';
import {
  handleClassCardActionClick,
  handleClassCardKeyDown,
} from '../utils/classCardInteraction';

const LEVEL_LABELS: Record<string, string> = {
  beginner: 'Cơ bản',
  intermediate: 'Trung cấp',
  advanced: 'Nâng cao',
  all_levels: 'Mọi trình độ',
};

function getTrainingLevelLabel(level?: string | null): string {
  if (!level) return 'Mọi trình độ';
  return LEVEL_LABELS[level.trim().toLowerCase()] ?? level;
}

interface Props {
  item: AvailableClass;
  busy: boolean;
  canBook: boolean;
  canAssist: boolean;
  memberEditorial?: boolean;
  selected?: boolean;
  onSelect?: (item: AvailableClass) => void;
  onBook: (item: AvailableClass) => void;
  onCancel: (item: AvailableClass) => void;
  onAssist: (item: AvailableClass) => void;
}

const formatDateShort = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(value));

const formatTimeShort = (value: string) =>
  new Date(value).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });

export function ClassCard({
  item,
  busy,
  canBook,
  canAssist,
  memberEditorial = false,
  selected = false,
  onSelect,
  onBook,
  onCancel,
  onAssist,
}: Props) {
  const isFull = item.availableSpots <= 0;
  const occupancyPct =
    item.capacity > 0 ? Math.min(100, Math.round((item.currentEnrolled / item.capacity) * 100)) : 0;
  const isAlmostFull = !isFull && occupancyPct >= 80;

  const progressColor = isFull
    ? 'bg-[var(--scms-danger)]'
    : isAlmostFull
      ? 'bg-[var(--scms-warn)]'
      : 'bg-[var(--scms-accent-hover)]';

  if (memberEditorial) {
    return (
      <article
        onClick={() => onSelect?.(item)}
        onKeyDown={(event) => handleClassCardKeyDown(event, item, onSelect)}
        tabIndex={onSelect ? 0 : undefined}
        role={onSelect ? 'button' : undefined}
        aria-pressed={onSelect ? selected : undefined}
        className={`scms-card-interactive group flex h-full flex-col overflow-hidden ${
          onSelect ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0806]' : ''
        } ${selected ? 'ring-2 ring-[#0A0806] border-[#0A0806]' : ''}`}
      >
        {/* Sharp #0A0806 Schedule Badge Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0A0806] px-4 py-2.5 text-white">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#D6FF68]" />
            <span>{formatDateShort(item.scheduleTime)}</span>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#D6FF68]">
            <Clock3 className="h-3.5 w-3.5 shrink-0" />
            <span>
              {formatTimeShort(item.scheduleTime)}–{formatTimeShort(item.endsAt)}
            </span>
            <span className="text-[11px] font-normal text-neutral-400">({item.durationMinutes}p)</span>
          </div>
        </div>

        <div className="flex flex-1 flex-col p-5">
          {/* Sport Tag + Availability */}
          <div className="flex items-start justify-between gap-2.5">
            <StatusBadge label={item.sportName ?? 'Lớp nhóm'} tone="lime" dot={false} />
            <StatusBadge
              label={isFull ? 'Danh sách chờ' : `Còn ${item.availableSpots} chỗ`}
              tone={isFull ? 'rose' : isAlmostFull ? 'amber' : 'sky'}
            />
          </div>

          {/* Editorial Title & Level */}
          <div className="mt-3">
            <h3 className="font-display text-2xl font-extrabold tracking-tight text-[var(--scms-text)] uppercase">
              {item.className}
            </h3>
            {item.level ? (
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--scms-text-muted)]">
                <Dumbbell className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
                {getTrainingLevelLabel(item.level)}
              </p>
            ) : null}
          </div>

          {/* Metadata */}
          <dl className="mt-4 space-y-2 border-y border-[var(--scms-border)] py-3 text-xs text-[var(--scms-text-secondary)]">
            <div className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 shrink-0 text-[var(--scms-accent-text)]" />
              <span className="truncate font-medium">
                {item.facilityName ?? 'Chưa xác định cơ sở'}
                {item.room ? (
                  <span className="text-[var(--scms-text-muted)]"> · {item.room}</span>
                ) : (
                  ''
                )}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <UserRound className="h-4 w-4 shrink-0 text-[var(--scms-info-text)]" />
              <span className="truncate font-medium">{item.coachName ?? 'Chưa phân công HLV'}</span>
            </div>
          </dl>

          {/* Lime Occupancy Progress Bar */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold tracking-wider text-[var(--scms-text-muted)] uppercase">
                Sĩ số lớp
              </span>
              <span className="font-mono font-bold tabular-nums text-[var(--scms-text)]">
                {item.currentEnrolled}/{item.capacity}{' '}
                <span className="font-sans text-[11px] font-normal text-[var(--scms-text-muted)]">
                  ({occupancyPct}%)
                </span>
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-[2px] bg-[var(--scms-surface-alt)]">
              <div
                className={`h-full transition-all duration-300 ${progressColor}`}
                style={{ width: `${occupancyPct}%` }}
              />
            </div>
          </div>

          {/* Actions */}
          {canBook ? (
            <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
              <Button
                variant="primary"
                size="sm"
                loading={busy}
                onClick={(e) => handleClassCardActionClick(e, () => onBook(item))}
                onKeyDown={(e) => e.stopPropagation()}
                fullWidth
                className="tracking-wide uppercase"
              >
                {isFull ? 'Vào ds chờ' : 'Đặt lớp'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={(e) => handleClassCardActionClick(e, () => onCancel(item))}
                onKeyDown={(e) => e.stopPropagation()}
                fullWidth
              >
                Hủy đặt chỗ
              </Button>
            </div>
          ) : null}
        </div>
      </article>
    );
  }

  return (
    <article className="scms-card-interactive group flex h-full flex-col p-5">
      {/* Top Row: Sport Tag + Availability */}
      <div className="flex items-start justify-between gap-2.5">
        <StatusBadge label={item.sportName ?? 'Lớp nhóm'} tone="lime" dot={false} />
        <StatusBadge
          label={isFull ? 'Danh sách chờ' : `Còn ${item.availableSpots} chỗ`}
          tone={isFull ? 'rose' : isAlmostFull ? 'amber' : 'sky'}
        />
      </div>

      {/* Title & Level */}
      <div className="mt-3">
        <h3 className="text-lg font-bold tracking-tight text-[var(--scms-text)] transition-colors group-hover:text-[var(--scms-accent-text)]">
          {item.className}
        </h3>
        {item.level ? (
          <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--scms-text-muted)]">
            <Dumbbell className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
            {getTrainingLevelLabel(item.level)}
          </p>
        ) : null}
      </div>

      {/* Schedule Chip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--scms-text)]">
          <CalendarDays className="h-4 w-4 shrink-0 text-[var(--scms-accent-text)]" />
          <span>{formatDateShort(item.scheduleTime)}</span>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[var(--scms-accent-text)]">
          <Clock3 className="h-3.5 w-3.5 shrink-0" />
          <span>
            {formatTimeShort(item.scheduleTime)}–{formatTimeShort(item.endsAt)}
          </span>
          <span className="text-[11px] font-normal text-[var(--scms-text-muted)]">
            ({item.durationMinutes}p)
          </span>
        </div>
      </div>

      {/* Metadata */}
      <dl className="mt-4 space-y-2 text-xs text-[var(--scms-text-secondary)]">
        <div className="flex items-center gap-2.5">
          <MapPin className="h-4 w-4 shrink-0 text-[var(--scms-accent-text)]" />
          <span className="truncate">
            {item.facilityName ?? 'Chưa xác định cơ sở'}
            {item.room ? <span className="text-[var(--scms-text-muted)]"> · {item.room}</span> : ''}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <UserRound className="h-4 w-4 shrink-0 text-[var(--scms-info-text)]" />
          <span className="truncate">{item.coachName ?? 'Chưa phân công HLV'}</span>
        </div>
      </dl>

      {/* Visual Occupancy Bar */}
      <div className="mt-4 border-t border-[var(--scms-border)] pt-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[var(--scms-text-muted)]">Sĩ số lớp</span>
          <span className="font-mono font-bold tabular-nums text-[var(--scms-text)]">
            {item.currentEnrolled}/{item.capacity}{' '}
            <span className="font-sans text-[11px] font-normal text-[var(--scms-text-muted)]">
              ({occupancyPct}%)
            </span>
          </span>
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--scms-surface-alt)]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${progressColor}`}
            style={{ width: `${occupancyPct}%` }}
          />
        </div>
      </div>

      {/* Actions */}
      {canBook ? (
        <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
          <Button
            variant="primary"
            size="sm"
            loading={busy}
            onClick={() => onBook(item)}
            fullWidth
          >
            {isFull ? 'Vào ds chờ' : 'Đặt lớp'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => onCancel(item)}
            fullWidth
          >
            Hủy đặt chỗ
          </Button>
        </div>
      ) : null}

      {canAssist ? (
        <div className="mt-auto pt-5">
          <Button
            variant="primary"
            size="sm"
            onClick={() => onAssist(item)}
            leftIcon={<UserCheck className="h-4 w-4" />}
            fullWidth
          >
            Đặt lớp hộ hội viên
          </Button>
        </div>
      ) : null}
    </article>
  );
}
