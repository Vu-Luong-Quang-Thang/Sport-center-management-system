import { useMemo } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, Users } from 'lucide-react';
import type { ClassItem } from '../types/scheduling';
import {
  formatCenterTime,
  getDefaultFutureVietnamDate,
  splitIsoToVietnamInputs,
} from '../utils/time';
import { ApprovalStatusBadge } from './StatusBadges';

interface WeeklyCalendarGridProps {
  classes: ClassItem[];
  weekOffset: number;
  onWeekOffsetChange: (nextOffset: number) => void;
  onSelectDetail: (classId: string) => void;
  showCoachName?: boolean;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

const WEEKDAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'] as const;

function parseDateToUtcMs(dateIso: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  return Date.UTC(y || 2026, (m || 1) - 1, d || 1);
}

function formatUtcMsToIso(ms: number): string {
  const date = new Date(ms);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDdMm(dateIso: string): string {
  const [, m, d] = dateIso.split('-');
  return `${d}/${m}`;
}

export function WeeklyCalendarGrid({
  classes,
  weekOffset,
  onWeekOffsetChange,
  onSelectDetail,
  showCoachName = true,
  emptyActionLabel,
  onEmptyAction,
}: WeeklyCalendarGridProps) {
  const todayIso = useMemo(() => getDefaultFutureVietnamDate(0), []);

  const currentMondayMs = useMemo(() => {
    const todayMs = parseDateToUtcMs(todayIso);
    const utcDay = new Date(todayMs).getUTCDay();
    const distanceToMonday = (utcDay + 6) % 7;
    return todayMs - distanceToMonday * 86_400_000;
  }, [todayIso]);

  const weekDays = useMemo(() => {
    const startMs = currentMondayMs + weekOffset * 7 * 86_400_000;
    return WEEKDAY_LABELS.map((label, idx) => {
      const iso = formatUtcMsToIso(startMs + idx * 86_400_000);
      return {
        label,
        iso,
        shortDate: formatDdMm(iso),
        isToday: iso === todayIso,
      };
    });
  }, [currentMondayMs, todayIso, weekOffset]);

  const weekClassesByDate = useMemo(() => {
    const map = new Map<string, ClassItem[]>();
    for (const day of weekDays) {
      map.set(day.iso, []);
    }
    const sorted = [...classes].sort(
      (a, b) => new Date(a.scheduleTime).getTime() - new Date(b.scheduleTime).getTime(),
    );
    for (const cls of sorted) {
      const dateIso = splitIsoToVietnamInputs(cls.scheduleTime).date;
      const bucket = map.get(dateIso);
      if (bucket) {
        bucket.push(cls);
      }
    }
    return map;
  }, [classes, weekDays]);

  const totalInWeek = useMemo(
    () => Array.from(weekClassesByDate.values()).reduce((sum, list) => sum + list.length, 0),
    [weekClassesByDate],
  );

  const nearestWeekInfo = useMemo(() => {
    if (totalInWeek > 0 || classes.length === 0) return null;
    const midWeekMs = parseDateToUtcMs(weekDays[3].iso);
    let closest = classes[0];
    let minDiff = Math.abs(parseDateToUtcMs(splitIsoToVietnamInputs(classes[0].scheduleTime).date) - midWeekMs);

    for (const item of classes) {
      const dIso = splitIsoToVietnamInputs(item.scheduleTime).date;
      const diff = Math.abs(parseDateToUtcMs(dIso) - midWeekMs);
      if (diff < minDiff) {
        minDiff = diff;
        closest = item;
      }
    }

    const closestIso = splitIsoToVietnamInputs(closest.scheduleTime).date;
    const closestMs = parseDateToUtcMs(closestIso);
    const closestDay = new Date(closestMs).getUTCDay();
    const targetMondayMs = closestMs - ((closestDay + 6) % 7) * 86_400_000;
    const diffWeeks = Math.round((targetMondayMs - currentMondayMs) / (7 * 86_400_000));
    return {
      offset: diffWeeks,
      dateLabel: `${formatDdMm(closestIso)}/${closestIso.slice(0, 4)}`,
      className: closest.className,
    };
  }, [classes, currentMondayMs, totalInWeek, weekDays]);

  const weekYear = weekDays[6]?.iso.slice(0, 4) ?? todayIso.slice(0, 4);
  const weekRangeLabel = `${weekDays[0]?.shortDate} – ${weekDays[6]?.shortDate}/${weekYear}`;

  return (
    <div className="space-y-4">
      {/* Week Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onWeekOffsetChange(weekOffset - 1)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
            Tuần trước
          </button>
          <button
            type="button"
            onClick={() => onWeekOffsetChange(0)}
            disabled={weekOffset === 0}
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
          >
            Tuần này
          </button>
          <button
            type="button"
            onClick={() => onWeekOffsetChange(weekOffset + 1)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Tuần sau
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <CalendarDays className="h-4 w-4 text-emerald-600" />
          <span>{weekRangeLabel}</span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
            {totalInWeek} buổi
          </span>
        </div>
      </div>

      {totalInWeek === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <CalendarDays className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-slate-800">
            Không có buổi học nào trong tuần {weekRangeLabel}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Chuyển tuần khác hoặc điều chỉnh bộ lọc để xem lịch các lớp học.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {nearestWeekInfo ? (
              <button
                type="button"
                onClick={() => onWeekOffsetChange(nearestWeekInfo.offset)}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Đến tuần có lớp ({nearestWeekInfo.dateLabel})
              </button>
            ) : null}
            {emptyActionLabel && onEmptyAction ? (
              <button
                type="button"
                onClick={onEmptyAction}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {emptyActionLabel}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {weekDays.map((day) => {
            const dayItems = weekClassesByDate.get(day.iso) ?? [];
            return (
              <div
                key={day.iso}
                className={`flex min-h-[220px] flex-col rounded-2xl border p-3 ${
                  day.isToday
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
                  <div>
                    <p
                      className={`text-xs font-bold ${
                        day.isToday ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {day.label}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">{day.shortDate}</p>
                  </div>
                  {day.isToday ? (
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      Hôm nay
                    </span>
                  ) : dayItems.length > 0 ? (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {dayItems.length}
                    </span>
                  ) : null}
                </div>

                {dayItems.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center text-center text-[11px] text-slate-400">
                    Trống lịch
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {dayItems.map((cls) => {
                      const isCancelled = !cls.status;
                      const isApproved = cls.approvalStatus.trim().toLowerCase() === 'approved';
                      return (
                        <button
                          key={cls.id}
                          type="button"
                          onClick={() => onSelectDetail(cls.id)}
                          className={`w-full rounded-xl border p-2.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-sm ${
                            isCancelled
                              ? 'border-slate-200 bg-slate-100/80 opacity-65'
                              : isApproved
                                ? 'border-emerald-200 bg-emerald-50/60 hover:border-emerald-400'
                                : 'border-amber-200 bg-amber-50/60 hover:border-amber-400'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-emerald-800">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3 w-3" />
                              {formatCenterTime(cls.scheduleTime)}–{formatCenterTime(cls.endsAt)}
                            </span>
                          </div>
                          <p
                            className={`mt-1 line-clamp-2 text-xs font-bold text-slate-900 ${
                              isCancelled ? 'line-through' : ''
                            }`}
                          >
                            {cls.className}
                          </p>
                          <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-600">
                            {cls.sportName ? (
                              <p className="truncate font-medium text-slate-700">{cls.sportName}</p>
                            ) : null}
                            <p className="flex items-center gap-1 truncate">
                              <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                              {cls.room ?? cls.facilityName ?? 'Phòng tập'}
                            </p>
                            {showCoachName && cls.coachName ? (
                              <p className="truncate text-slate-500">HLV: {cls.coachName}</p>
                            ) : null}
                            <p className="flex items-center gap-1 font-semibold text-slate-800">
                              <Users className="h-3 w-3 text-slate-400" />
                              {cls.currentEnrolled}/{cls.capacity}
                            </p>
                          </div>
                          {!isApproved ? (
                            <div className="mt-2">
                              <ApprovalStatusBadge status={cls.approvalStatus} />
                            </div>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
