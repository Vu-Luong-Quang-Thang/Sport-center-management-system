import { DAY_OF_WEEK_OPTIONS, type ScheduleEndMode, type ScheduleType } from '../types/scheduling';
import { SCHEDULE_END_MODE_OPTIONS } from '../utils/levels';
import { getWeekdayNumberFromDateString } from '../utils/time';

interface ScheduleConfigPanelProps {
  scheduleType: ScheduleType;
  onScheduleTypeChange: (next: ScheduleType) => void;
  startDate: string;
  onStartDateChange: (nextDate: string) => void;
  startTime: string;
  onStartTimeChange: (nextTime: string) => void;
  durationMinutes: number;
  onDurationMinutesChange: (nextDuration: number) => void;
  daysOfWeek: number[];
  onToggleDayOfWeek: (dayValue: number) => void;
  endMode: ScheduleEndMode;
  onEndModeChange: (nextMode: ScheduleEndMode) => void;
  weeks: number;
  onWeeksChange: (nextWeeks: number) => void;
  endDate: string;
  onEndDateChange: (nextEndDate: string) => void;
  totalSessions: number;
  onTotalSessionsChange: (nextTotalSessions: number) => void;
}

export function ScheduleConfigPanel({
  scheduleType,
  onScheduleTypeChange,
  startDate,
  onStartDateChange,
  startTime,
  onStartTimeChange,
  durationMinutes,
  onDurationMinutesChange,
  daysOfWeek,
  onToggleDayOfWeek,
  endMode,
  onEndModeChange,
  weeks,
  onWeeksChange,
  endDate,
  onEndDateChange,
  totalSessions,
  onTotalSessionsChange,
}: ScheduleConfigPanelProps) {
  const startDateWeekday = getWeekdayNumberFromDateString(startDate);
  const startDayNotSelected =
    scheduleType === 'RECURRING' && startDateWeekday !== null && !daysOfWeek.includes(startDateWeekday);

  return (
    <div className="space-y-4 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold tracking-wider text-[var(--scms-text-secondary)] uppercase">
          Cấu hình lịch học
        </span>
        <div className="inline-flex rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-1">
          {(['ONE_TIME', 'RECURRING'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => onScheduleTypeChange(type)}
              className={`rounded-[var(--scms-radius-btn)] px-3 py-1.5 text-xs transition-all ${
                scheduleType === type
                  ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                  : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface-alt)] hover:text-[var(--scms-text)]'
              }`}
            >
              {type === 'ONE_TIME' ? 'Một buổi' : 'Định kỳ hàng tuần'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="builder-start-date" className="scms-label mb-1.5">
            Ngày bắt đầu (Buổi 1) <span className="text-[var(--scms-danger)]">*</span>
          </label>
          <input
            id="builder-start-date"
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            className="scms-input"
          />
        </div>

        <div>
          <label htmlFor="builder-start-time" className="scms-label mb-1.5">
            Giờ bắt đầu (UTC+7) <span className="text-[var(--scms-danger)]">*</span>
          </label>
          <input
            id="builder-start-time"
            type="time"
            value={startTime}
            onChange={(e) => onStartTimeChange(e.target.value)}
            className="scms-input"
          />
        </div>

        <div>
          <label htmlFor="builder-duration" className="scms-label mb-1.5">
            Thời lượng (30–180 phút)
          </label>
          <input
            id="builder-duration"
            type="number"
            min={30}
            max={180}
            step={5}
            value={durationMinutes}
            onChange={(e) => onDurationMinutesChange(Number(e.target.value))}
            className="scms-input tabular-nums"
          />
        </div>
      </div>

      {scheduleType === 'RECURRING' ? (
        <div className="space-y-4 border-t border-[var(--scms-border)] pt-3">
          <div>
            <label className="scms-label mb-1.5">
              Các thứ lặp trong tuần (Buổi 1 phải thuộc danh sách này)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DAY_OF_WEEK_OPTIONS.map((day) => {
                const selected = daysOfWeek.includes(day.value);
                return (
                  <button
                    key={day.value}
                    type="button"
                    onClick={() => onToggleDayOfWeek(day.value)}
                    className={`rounded-[var(--scms-radius-btn)] border px-3 py-1.5 text-xs transition-all ${
                      selected
                        ? 'border-[var(--scms-accent-hover)] bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                        : 'border-[var(--scms-border)] bg-[var(--scms-surface)] font-medium text-[var(--scms-text-secondary)] hover:border-[var(--scms-border-strong)] hover:text-[var(--scms-text)]'
                    }`}
                    title={day.fullLabel}
                  >
                    {day.shortLabel}
                  </button>
                );
              })}
            </div>
            {startDayNotSelected ? (
              <p className="mt-1.5 text-[11px] font-medium text-[var(--scms-danger-text)]">
                Ngày bắt đầu đang chọn chưa nằm trong các thứ lặp lại.
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="scms-label mb-1.5 block">Cách xác định điểm kết thúc</span>
              <div className="inline-flex w-full flex-wrap gap-1 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-1">
                {SCHEDULE_END_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onEndModeChange(opt.value)}
                    className={`flex-1 rounded-[var(--scms-radius-btn)] px-2.5 py-1.5 text-xs whitespace-nowrap transition-all ${
                      endMode === opt.value
                        ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                        : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface-alt)] hover:text-[var(--scms-text)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              {endMode === 'BY_WEEKS' ? (
                <>
                  <label htmlFor="builder-weeks" className="scms-label mb-1.5">
                    Số tuần lặp (1–24 tuần) <span className="text-[var(--scms-danger)]">*</span>
                  </label>
                  <input
                    id="builder-weeks"
                    type="number"
                    min={1}
                    max={24}
                    value={weeks}
                    onChange={(e) => onWeeksChange(Number(e.target.value))}
                    className="scms-input tabular-nums"
                  />
                </>
              ) : endMode === 'BY_END_DATE' ? (
                <>
                  <label htmlFor="builder-end-date" className="scms-label mb-1.5">
                    Ngày kết thúc (tối đa 180 ngày) <span className="text-[var(--scms-danger)]">*</span>
                  </label>
                  <input
                    id="builder-end-date"
                    type="date"
                    min={startDate || undefined}
                    value={endDate}
                    onChange={(e) => onEndDateChange(e.target.value)}
                    className="scms-input"
                  />
                </>
              ) : (
                <>
                  <label htmlFor="builder-total-sessions" className="scms-label mb-1.5">
                    Tổng số buổi (1–72 buổi) <span className="text-[var(--scms-danger)]">*</span>
                  </label>
                  <input
                    id="builder-total-sessions"
                    type="number"
                    min={1}
                    max={72}
                    value={totalSessions}
                    onChange={(e) => onTotalSessionsChange(Number(e.target.value))}
                    className="scms-input tabular-nums"
                  />
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
