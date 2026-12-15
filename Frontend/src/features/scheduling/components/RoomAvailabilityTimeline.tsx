import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type { RoomAvailabilityResponse } from '../types/scheduling';
import { formatDateOnlyDisplay } from '../utils/time';

interface RoomAvailabilityTimelineProps {
  facilityId: string;
  roomId: string;
  date: string;
  coachId?: string;
  excludeClassId?: string;
  selectedStartTime?: string;
  selectedDurationMinutes?: number;
  onSelectStartTime?: (startTime: string) => void;
}

const OPEN_MINUTES = 6 * 60; // 06:00
const CLOSE_MINUTES = 22 * 60; // 22:00
const TOTAL_MINUTES = CLOSE_MINUTES - OPEN_MINUTES; // 960 minutes
const AXIS_MARKS = ['06:00', '10:00', '14:00', '18:00', '22:00'];

function parseHHmmToMinutes(hhmm: string): number | null {
  const parts = hhmm.trim().split(':');
  if (parts.length < 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

export function RoomAvailabilityTimeline({
  facilityId,
  roomId,
  date,
  coachId,
  excludeClassId,
  selectedStartTime,
  selectedDurationMinutes,
  onSelectStartTime,
}: RoomAvailabilityTimelineProps) {
  const [data, setData] = useState<RoomAvailabilityResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadAvailability = useCallback(
    async (isCancelled?: () => boolean) => {
      const requestSeq = ++requestSeqRef.current;
      const shouldIgnore = () =>
        !isMountedRef.current || requestSeq !== requestSeqRef.current || Boolean(isCancelled?.());

      if (!facilityId || !roomId || !date) {
        setData(null);
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await schedulingApi.getRoomAvailability(
          facilityId,
          roomId,
          date,
          coachId || undefined,
          excludeClassId || undefined,
        );
        if (shouldIgnore()) return;
        setData(res);
      } catch (err: unknown) {
        if (shouldIgnore()) return;
        setData(null);
        setError(err instanceof ApiError ? err.message : 'Không thể tải lịch trống phòng.');
      } finally {
        if (!shouldIgnore()) {
          setLoading(false);
        }
      }
    },
    [coachId, date, excludeClassId, facilityId, roomId],
  );

  useEffect(() => {
    let active = true;
    void loadAvailability(() => !active);
    return () => {
      active = false;
    };
  }, [loadAvailability]);

  const selectedWindowPct = useMemo(() => {
    if (!selectedStartTime || !selectedDurationMinutes || selectedDurationMinutes <= 0) {
      return null;
    }
    const startMin = parseHHmmToMinutes(selectedStartTime);
    if (startMin === null) return null;
    const endMin = startMin + selectedDurationMinutes;
    const clampedStart = Math.max(OPEN_MINUTES, Math.min(CLOSE_MINUTES, startMin));
    const clampedEnd = Math.max(OPEN_MINUTES, Math.min(CLOSE_MINUTES, endMin));
    if (clampedEnd <= clampedStart) return null;
    return {
      left: ((clampedStart - OPEN_MINUTES) / TOTAL_MINUTES) * 100,
      width: ((clampedEnd - clampedStart) / TOTAL_MINUTES) * 100,
    };
  }, [selectedDurationMinutes, selectedStartTime]);

  if (!facilityId || !roomId || !date) {
    return (
      <div className="rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] px-4 py-3 text-xs text-[var(--scms-text-muted)]">
        Chọn <strong>Cơ sở</strong>, <strong>Phòng tập</strong> và <strong>Ngày bắt đầu</strong> để xem các khung giờ phòng còn trống (06:00–22:00).
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-[var(--scms-accent-text)]" />
          <div>
            <p className="text-xs font-bold text-[var(--scms-text)]">
              Lịch trống phòng {data ? `"${data.roomName}"` : ''} · {formatDateOnlyDisplay(date)}
            </p>
            <p className="text-[11px] text-[var(--scms-text-muted)]">
              {data
                ? `Sức chứa tối đa ${data.roomMaxCapacity} người · Khung giờ ${data.openingTime}–${data.closingTime}`
                : 'Đang kiểm tra lịch phòng & huấn luyện viên...'}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => void loadAvailability()}
          disabled={loading}
          leftIcon={<RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />}
        >
          Làm mới
        </Button>
      </div>

      {error ? (
        <p className="text-xs font-medium text-[var(--scms-danger-text)]">{error}</p>
      ) : data ? (
        <>
          {/* Proportional 06:00 - 22:00 Timeline Bar */}
          <div className="space-y-1.5">
            <div className="relative h-7 w-full overflow-hidden rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-emerald-500/15">
              {data.busySlots.map((slot) => {
                const startMin = parseHHmmToMinutes(slot.startTime);
                const endMin = parseHHmmToMinutes(slot.endTime);
                if (startMin === null || endMin === null) return null;
                const clampedStart = Math.max(OPEN_MINUTES, Math.min(CLOSE_MINUTES, startMin));
                const clampedEnd = Math.max(OPEN_MINUTES, Math.min(CLOSE_MINUTES, endMin));
                if (clampedEnd <= clampedStart) return null;
                const left = ((clampedStart - OPEN_MINUTES) / TOTAL_MINUTES) * 100;
                const width = ((clampedEnd - clampedStart) / TOTAL_MINUTES) * 100;
                const isPending = slot.approvalStatus.toLowerCase() === 'pending';

                return (
                  <div
                    key={`${slot.classId}-${slot.startTime}`}
                    title={`${slot.className} (${slot.startTime}–${slot.endTime}) · ${isPending ? 'Chờ duyệt' : 'Đã duyệt'}`}
                    style={{ left: `${left}%`, width: `${Math.max(width, 1.2)}%` }}
                    className={`absolute top-0 bottom-0 border-x ${
                      isPending
                        ? 'border-amber-600/60 bg-amber-400/75'
                        : 'border-rose-700/60 bg-rose-500/80'
                    }`}
                  />
                );
              })}

              {selectedWindowPct ? (
                <div
                  title="Khung giờ bạn đang chọn"
                  style={{
                    left: `${selectedWindowPct.left}%`,
                    width: `${Math.max(selectedWindowPct.width, 1.2)}%`,
                  }}
                  className="pointer-events-none absolute top-0 bottom-0 border-2 border-[var(--scms-accent)] bg-[var(--scms-accent)]/25"
                />
              ) : null}
            </div>

            <div className="flex justify-between font-mono text-[10px] text-[var(--scms-text-muted)]">
              {AXIS_MARKS.map((mark) => (
                <span key={mark}>{mark}</span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--scms-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500/35 ring-1 ring-emerald-600/40" />
                Giờ trống
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-500/80" />
                Lớp đã duyệt
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-amber-400/80" />
                Đề xuất chờ duyệt
              </span>
              {selectedWindowPct ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs border-2 border-[var(--scms-accent)] bg-[var(--scms-accent)]/25" />
                  Giờ đang chọn
                </span>
              ) : null}
            </div>
          </div>

          {/* Clickable Free Slots */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold tracking-wide text-[var(--scms-text-secondary)] uppercase">
              Khung giờ trống ({data.freeSlots.length}) — bấm để chọn nhanh giờ bắt đầu
            </p>
            {data.freeSlots.length === 0 ? (
              <p className="text-xs font-medium text-[var(--scms-danger-text)]">
                Phòng đã kín lịch toàn bộ khung 06:00–22:00 trong ngày này.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {data.freeSlots.map((slot) => (
                  <button
                    key={`${slot.startTime}-${slot.endTime}`}
                    type="button"
                    onClick={() => onSelectStartTime?.(slot.startTime)}
                    className="inline-flex items-center gap-1.5 rounded-[var(--scms-radius-btn)] border border-emerald-600/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-700 transition-colors hover:border-[var(--scms-accent)] hover:bg-[var(--scms-accent-bg)] hover:text-[var(--scms-accent-text)] dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {slot.startTime}–{slot.endTime} ({slot.durationMinutes}p)
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Busy Slots List */}
          {data.busySlots.length > 0 ? (
            <div className="space-y-1.5 border-t border-[var(--scms-border)] pt-2.5">
              <p className="text-[11px] font-bold tracking-wide text-[var(--scms-text-secondary)] uppercase">
                Lịch bận trong ngày ({data.busySlots.length})
              </p>
              <div className="space-y-1.5">
                {data.busySlots.map((busy) => {
                  const isPending = busy.approvalStatus.toLowerCase() === 'pending';
                  const sourceLabel =
                    busy.conflictSource === 'room_and_coach'
                      ? 'Phòng & HLV'
                      : busy.conflictSource === 'coach'
                        ? 'HLV bận'
                        : 'Phòng bận';
                  return (
                    <div
                      key={`${busy.classId}-${busy.startTime}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface)] px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-[var(--scms-danger)]" />
                        <span className="font-mono font-bold text-[var(--scms-text)]">
                          {busy.startTime}–{busy.endTime}
                        </span>
                        <span className="font-semibold text-[var(--scms-text)]">
                          {busy.className}
                        </span>
                        {busy.coachName ? (
                          <span className="text-[11px] text-[var(--scms-text-muted)]">
                            · {busy.coachName}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="rounded-full border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-2 py-0.5 font-medium text-[var(--scms-text-secondary)]">
                          {sourceLabel}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                            isPending
                              ? 'bg-[var(--scms-warn-bg)] text-[var(--scms-warn-text)]'
                              : 'bg-[var(--scms-danger-bg)] text-[var(--scms-danger-text)]'
                          }`}
                        >
                          {isPending ? <AlertTriangle className="h-3 w-3" /> : null}
                          {isPending ? 'Chờ duyệt' : 'Đã duyệt'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
