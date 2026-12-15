import { useEffect, useMemo, useState } from 'react';
import { Building2, Eye, Lock, Send } from 'lucide-react';
import { AlertBanner, Button, SectionCard } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type {
  ClassItem,
  ClassTypeValue,
  CoachSportAssignment,
  FacilitySportOption,
  RoomOption,
  ScheduleConflictDetail,
  ScheduleEndMode,
  SchedulePreviewRequest,
  SchedulePreviewResult,
  ScheduleType,
} from '../types/scheduling';
import {
  CLASS_LEVEL_OPTIONS,
  CLASS_TYPE_OPTIONS,
  extractScheduleConflicts,
  getRoomTypeLabel,
} from '../utils/levels';
import {
  getDefaultFutureVietnamDate,
  getWeekdayNumberFromDateString,
  toBackendTimeOnly,
} from '../utils/time';
import { RoomAvailabilityTimeline } from './RoomAvailabilityTimeline';
import { ScheduleConfigPanel } from './ScheduleConfigPanel';
import { SchedulePreviewPanel } from './SchedulePreviewPanel';

interface CoachProposeClassFormProps {
  coachIdFromAuth: string | null;
  onCreated: (created: ClassItem[]) => void;
}

export function CoachProposeClassForm({
  coachIdFromAuth,
  onCreated,
}: CoachProposeClassFormProps) {
  const defaultDate = useMemo(() => getDefaultFutureVietnamDate(2), []);
  const defaultEndDate = useMemo(() => getDefaultFutureVietnamDate(30), []);
  const defaultWeekday = useMemo(() => getWeekdayNumberFromDateString(defaultDate) ?? 1, [defaultDate]);

  const [assignment, setAssignment] = useState<CoachSportAssignment | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [offeredSports, setOfferedSports] = useState<FacilitySportOption[]>([]);
  const [loadingSports, setLoadingSports] = useState(false);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const [sportId, setSportId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [classType, setClassType] = useState<ClassTypeValue>('group');
  const [className, setClassName] = useState('');
  const [level, setLevel] = useState('all_levels');
  const [capacity, setCapacity] = useState(10);

  const [scheduleType, setScheduleType] = useState<ScheduleType>('ONE_TIME');
  const [startDate, setStartDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([defaultWeekday]);
  const [endMode, setEndMode] = useState<ScheduleEndMode>('BY_WEEKS');
  const [weeks, setWeeks] = useState(4);
  const [endDate, setEndDate] = useState(defaultEndDate);
  const [totalSessions, setTotalSessions] = useState(8);

  const [previewResult, setPreviewResult] = useState<SchedulePreviewResult | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitConflicts, setSubmitConflicts] = useState<ScheduleConflictDetail[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const lockedFacilityId = assignment?.facilityId ?? '';

  // Load coach's assigned facility + specialized sports
  useEffect(() => {
    if (!coachIdFromAuth) {
      setLoadingProfile(false);
      setProfileError('Không xác định được hồ sơ huấn luyện viên từ phiên đăng nhập.');
      return;
    }

    let active = true;
    setLoadingProfile(true);
    setProfileError(null);

    schedulingApi
      .getCoachSports(coachIdFromAuth, false)
      .then((res) => {
        if (!active) return;
        setAssignment(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setProfileError(
          err instanceof ApiError ? err.message : 'Không thể tải thông tin cơ sở & chuyên môn HLV.',
        );
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [coachIdFromAuth]);

  // Intersect coach's qualified sports with sports offered at their locked facility
  useEffect(() => {
    if (!lockedFacilityId || !assignment) {
      setOfferedSports([]);
      setSportId('');
      return;
    }

    const qualifiedIds = new Set(assignment.sports.filter((s) => s.isActive).map((s) => s.id));
    let active = true;
    setLoadingSports(true);

    schedulingApi
      .getFacilitySports(lockedFacilityId, false)
      .then((res) => {
        if (!active) return;
        const validSports = res.sports.filter(
          (s) => s.isOfferedAtFacility && s.sportIsActive && qualifiedIds.has(s.sportId),
        );
        setOfferedSports(validSports);
        setSportId((prev) =>
          prev && validSports.some((s) => s.sportId === prev)
            ? prev
            : validSports[0]?.sportId ?? '',
        );
      })
      .catch(() => {
        if (active) setOfferedSports([]);
      })
      .finally(() => {
        if (active) setLoadingSports(false);
      });

    return () => {
      active = false;
    };
  }, [assignment, lockedFacilityId]);

  const selectedSport = useMemo(
    () => offeredSports.find((s) => s.sportId === sportId) ?? null,
    [offeredSports, sportId],
  );

  useEffect(() => {
    if (!selectedSport) return;
    if (selectedSport.requiresPrivateClass) {
      setClassType('private');
      setCapacity((prev) => Math.min(Math.max(1, prev), 4));
    } else if (!selectedSport.supportsPrivateClass) {
      setClassType('group');
    }
  }, [selectedSport]);

  // Cascade: (lockedFacilityId, sportId) -> rooms
  useEffect(() => {
    if (!lockedFacilityId || !sportId) {
      setRooms([]);
      setRoomId('');
      return;
    }

    let active = true;
    setLoadingRooms(true);
    setRoomId('');
    setPreviewResult(null);

    schedulingApi
      .getFacilityRooms(lockedFacilityId, sportId, false)
      .then((roomList) => {
        if (!active) return;
        const activeRooms = roomList.filter((r) => r.isActive);
        setRooms(activeRooms);
        if (activeRooms.length > 0) {
          setRoomId(activeRooms[0].id);
        }
      })
      .catch(() => {
        if (active) setRooms([]);
      })
      .finally(() => {
        if (active) setLoadingRooms(false);
      });

    return () => {
      active = false;
    };
  }, [lockedFacilityId, sportId]);

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === roomId) ?? null,
    [rooms, roomId],
  );

  const maxAllowedCapacity = useMemo(() => {
    const roomCap = selectedRoom?.maxCapacity ?? 500;
    return classType === 'private' ? Math.min(roomCap, 4) : roomCap;
  }, [classType, selectedRoom]);

  const capacityExceedsRoom = selectedRoom !== null && capacity > selectedRoom.maxCapacity;
  const capacityExceedsPrivateLimit = classType === 'private' && capacity > 4;

  const handleStartDateChange = (nextDate: string) => {
    setStartDate(nextDate);
    setPreviewResult(null);
    const weekday = getWeekdayNumberFromDateString(nextDate);
    if (weekday !== null) {
      setDaysOfWeek((prev) => (prev.includes(weekday) ? prev : [...prev, weekday]));
    }
    if (endDate && nextDate > endDate) {
      setEndDate(nextDate);
    }
  };

  const toggleDayOfWeek = (dayValue: number) => {
    setPreviewResult(null);
    setDaysOfWeek((prev) => {
      if (prev.includes(dayValue)) {
        return prev.length === 1 ? prev : prev.filter((d) => d !== dayValue);
      }
      return [...prev, dayValue];
    });
  };

  const buildPreviewPayload = (): SchedulePreviewRequest => ({
    scheduleType,
    startDate,
    startTime: toBackendTimeOnly(startTime),
    durationMinutes: Number(durationMinutes),
    daysOfWeek: scheduleType === 'RECURRING' ? daysOfWeek : undefined,
    endMode: scheduleType === 'RECURRING' ? endMode : undefined,
    weeks: scheduleType === 'RECURRING' && endMode === 'BY_WEEKS' ? Number(weeks) : undefined,
    endDate: scheduleType === 'RECURRING' && endMode === 'BY_END_DATE' ? endDate : undefined,
    totalSessions:
      scheduleType === 'RECURRING' && endMode === 'BY_SESSIONS' ? Number(totalSessions) : undefined,
    facilityId: lockedFacilityId || undefined,
    roomId: roomId || undefined,
    coachId: coachIdFromAuth || undefined,
  });

  const handlePreview = async () => {
    setFormError(null);
    setSubmitConflicts([]);
    setSuccessMessage(null);
    if (!startDate || !startTime) {
      setFormError('Vui lòng chọn ngày bắt đầu và giờ học trước khi xem trước.');
      return;
    }

    setPreviewing(true);
    try {
      const result = await schedulingApi.previewSchedule(buildPreviewPayload());
      setPreviewResult(result);
    } catch (err: unknown) {
      setFormError(err instanceof ApiError ? err.message : 'Không thể xem trước lịch học.');
    } finally {
      setPreviewing(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setSubmitConflicts([]);
    setSuccessMessage(null);

    if (!lockedFacilityId) {
      setFormError('Tài khoản của bạn chưa được gán cơ sở trực thuộc nên chưa thể đề xuất mở lớp.');
      return;
    }
    if (!sportId || !roomId) {
      setFormError('Vui lòng chọn Bộ môn chuyên môn và Phòng tập.');
      return;
    }
    if (className.trim().length === 0) {
      setFormError('Vui lòng nhập tên lớp học.');
      return;
    }
    if (capacity <= 0) {
      setFormError('Sĩ số tối đa phải lớn hơn 0.');
      return;
    }
    if (selectedRoom && capacity > selectedRoom.maxCapacity) {
      setFormError(
        `Sĩ số tối đa (${capacity}) vượt quá sức chứa phòng "${selectedRoom.name}" (${selectedRoom.maxCapacity} người).`,
      );
      return;
    }
    if (classType === 'private' && capacity > 4) {
      setFormError('Lớp riêng (1-1 / đặc thù) chỉ cho phép tối đa 4 học viên mỗi buổi.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await schedulingApi.proposeClasses({
        facilityId: lockedFacilityId,
        sportId,
        roomId,
        classType,
        className: className.trim(),
        scheduleType,
        startDate,
        startTime: toBackendTimeOnly(startTime),
        durationMinutes: Number(durationMinutes),
        capacity: Number(capacity),
        level,
        daysOfWeek: scheduleType === 'RECURRING' ? daysOfWeek : undefined,
        endMode: scheduleType === 'RECURRING' ? endMode : undefined,
        weeks: scheduleType === 'RECURRING' && endMode === 'BY_WEEKS' ? Number(weeks) : undefined,
        endDate: scheduleType === 'RECURRING' && endMode === 'BY_END_DATE' ? endDate : undefined,
        totalSessions:
          scheduleType === 'RECURRING' && endMode === 'BY_SESSIONS'
            ? Number(totalSessions)
            : undefined,
      });

      setSuccessMessage(
        `Đã gửi đề xuất ${created.length} buổi lớp "${created[0]?.className ?? className}" chờ Quản lý phê duyệt.`,
      );
      setClassName('');
      setPreviewResult(null);
      onCreated(created);
    } catch (err: unknown) {
      const conflicts = extractScheduleConflicts(err);
      setSubmitConflicts(conflicts);
      setFormError(err instanceof ApiError ? err.message : 'Gửi đề xuất mở lớp thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const canChooseClassType =
    Boolean(selectedSport?.supportsPrivateClass && !selectedSport?.requiresPrivateClass);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <SectionCard
        className="lg:col-span-7"
        title="Đề xuất mở lớp học (Huấn luyện viên)"
        subtitle="Bạn chỉ đề xuất lớp tại đúng cơ sở trực thuộc và trong các bộ môn đã được gán chuyên môn. Buổi đầu cách hiện tại ≥ 24 giờ."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] px-3 py-1 text-[11px] font-bold text-[var(--scms-info-text)]">
            <Send className="h-3.5 w-3.5" />
            HLV · Chờ duyệt
          </span>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {profileError ? (
            <AlertBanner variant="error" title="Không tải được hồ sơ HLV" message={profileError} />
          ) : null}

          {!loadingProfile && assignment && !assignment.facilityId ? (
            <AlertBanner
              variant="warning"
              title="Chưa gán cơ sở trực thuộc"
              message="Tài khoản HLV của bạn chưa được Quản lý trung tâm gán cơ sở trực thuộc (1 HLV = 1 cơ sở). Hãy liên hệ Quản lý để gán cơ sở trước khi gửi đề xuất."
            />
          ) : null}

          {formError ? (
            <AlertBanner variant="error" title="Không thể gửi đề xuất" message={formError} />
          ) : null}

          {submitConflicts.length > 0 ? (
            <div className="space-y-1.5 rounded-[var(--scms-radius-card)] border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] p-3.5">
              <p className="text-xs font-bold text-[var(--scms-danger-text)]">
                Chi tiết các buổi trùng lịch ({submitConflicts.length}):
              </p>
              <ul className="max-h-40 list-disc space-y-1 overflow-y-auto pl-4 text-[11px] text-[var(--scms-danger-text)]">
                {submitConflicts.map((c, idx) => (
                  <li key={`${c.sessionNumber}-${c.conflictingClassId}-${idx}`}>{c.message}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {successMessage ? (
            <AlertBanner variant="success" title="Đã gửi đề xuất" message={successMessage} />
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            {/* 1. Locked Facility */}
            <div className="sm:col-span-2">
              <span className="scms-label mb-1.5 flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
                1. Cơ sở trực thuộc (Khóa theo phân công)
              </span>
              <div className="flex items-center justify-between gap-3 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3.5 py-2.5 text-sm">
                <span className="font-bold text-[var(--scms-text)]">
                  {loadingProfile
                    ? 'Đang tải cơ sở trực thuộc...'
                    : assignment?.facilityName ?? 'Chưa gán cơ sở'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--scms-border)] bg-[var(--scms-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--scms-text-muted)]">
                  <Lock className="h-3 w-3" />
                  1 HLV · 1 Cơ sở
                </span>
              </div>
            </div>

            {/* 2. Specialized Sports at Locked Facility */}
            <div>
              <label htmlFor="coach-sport" className="scms-label mb-1.5">
                2. Bộ môn chuyên môn <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="coach-sport"
                value={sportId}
                disabled={!lockedFacilityId || loadingSports || offeredSports.length === 0}
                onChange={(e) => {
                  setSportId(e.target.value);
                  setFormError(null);
                  setSubmitConflicts([]);
                }}
                className="scms-select"
              >
                {!lockedFacilityId ? (
                  <option value="">Chưa có cơ sở trực thuộc</option>
                ) : loadingSports ? (
                  <option value="">Đang tải bộ môn chuyên môn...</option>
                ) : offeredSports.length === 0 ? (
                  <option value="">Chưa có bộ môn phù hợp tại cơ sở</option>
                ) : (
                  offeredSports.map((s) => (
                    <option key={s.sportId} value={s.sportId}>
                      {s.sportName}
                      {s.requiresPrivateClass ? ' (Bắt buộc lớp riêng)' : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* 3. Room filtered by Locked Facility + Sport */}
            <div>
              <label htmlFor="coach-room" className="scms-label mb-1.5">
                3. Phòng tập tại cơ sở <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="coach-room"
                value={roomId}
                disabled={!sportId || loadingRooms || rooms.length === 0}
                onChange={(e) => {
                  setRoomId(e.target.value);
                  setPreviewResult(null);
                  setFormError(null);
                  setSubmitConflicts([]);
                }}
                className="scms-select"
              >
                {!sportId ? (
                  <option value="">Chọn bộ môn trước...</option>
                ) : loadingRooms ? (
                  <option value="">Đang tải phòng tập...</option>
                ) : rooms.length === 0 ? (
                  <option value="">Chưa có phòng phù hợp bộ môn này</option>
                ) : (
                  rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} · Tối đa {r.maxCapacity} người ({getRoomTypeLabel(r.roomType)})
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Class Name */}
            <div className="sm:col-span-2">
              <label htmlFor="coach-class-name" className="scms-label mb-1.5">
                Tên lớp đề xuất <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="coach-class-name"
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="VD: Yoga Sáng / Kỹ thuật Boxing Cơ Bản"
                maxLength={200}
                className="scms-input"
              />
            </div>

            {/* Class Type (only shown when sport supports multiple class types) */}
            {canChooseClassType ? (
              <div>
                <label htmlFor="coach-class-type" className="scms-label mb-1.5">
                  Hình thức lớp
                </label>
                <select
                  id="coach-class-type"
                  value={classType}
                  onChange={(e) => {
                    const nextType = e.target.value as ClassTypeValue;
                    setClassType(nextType);
                    if (nextType === 'private' && capacity > 4) {
                      setCapacity(1);
                    }
                  }}
                  className="scms-select"
                >
                  {CLASS_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {/* Standardized Level */}
            <div className={canChooseClassType ? '' : 'sm:col-span-2'}>
              <label htmlFor="coach-level" className="scms-label mb-1.5">
                Trình độ <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="coach-level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="scms-select"
              >
                {CLASS_LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl.value} value={lvl.value}>
                    {lvl.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Capacity constrained by Room MaxCapacity */}
            <div className="sm:col-span-2">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="coach-capacity" className="scms-label">
                  Sĩ số tối đa <span className="text-[var(--scms-danger)]">*</span>
                </label>
                {selectedRoom ? (
                  <span className="rounded-full border border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--scms-info-text)] tabular-nums">
                    Sức chứa phòng "{selectedRoom.name}": {selectedRoom.maxCapacity} người
                  </span>
                ) : null}
              </div>
              <input
                id="coach-capacity"
                type="number"
                min={1}
                max={maxAllowedCapacity}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className={`scms-input tabular-nums ${
                  capacityExceedsRoom || capacityExceedsPrivateLimit
                    ? 'border-[var(--scms-danger)] ring-1 ring-[var(--scms-danger)]'
                    : ''
                }`}
              />
              {capacityExceedsRoom && selectedRoom ? (
                <p className="mt-1.5 text-xs font-semibold text-[var(--scms-danger-text)]">
                  Không thể đề xuất lớp {capacity} người trong phòng "{selectedRoom.name}" có sức chứa tối đa {selectedRoom.maxCapacity} người.
                </p>
              ) : capacityExceedsPrivateLimit ? (
                <p className="mt-1.5 text-xs font-semibold text-[var(--scms-danger-text)]">
                  Lớp riêng (1-1 / đặc thù) chỉ cho phép tối đa 4 học viên.
                </p>
              ) : null}
            </div>
          </div>

          <RoomAvailabilityTimeline
            facilityId={lockedFacilityId}
            roomId={roomId}
            date={startDate}
            coachId={coachIdFromAuth ?? undefined}
            selectedStartTime={startTime}
            selectedDurationMinutes={durationMinutes}
            onSelectStartTime={(timeStr) => {
              setStartTime(timeStr);
              setPreviewResult(null);
            }}
          />

          <ScheduleConfigPanel
            scheduleType={scheduleType}
            onScheduleTypeChange={(next) => {
              setScheduleType(next);
              setPreviewResult(null);
            }}
            startDate={startDate}
            onStartDateChange={handleStartDateChange}
            startTime={startTime}
            onStartTimeChange={(next) => {
              setStartTime(next);
              setPreviewResult(null);
            }}
            durationMinutes={durationMinutes}
            onDurationMinutesChange={(next) => {
              setDurationMinutes(next);
              setPreviewResult(null);
            }}
            daysOfWeek={daysOfWeek}
            onToggleDayOfWeek={toggleDayOfWeek}
            endMode={endMode}
            onEndModeChange={(next) => {
              setEndMode(next);
              setPreviewResult(null);
            }}
            weeks={weeks}
            onWeeksChange={(next) => {
              setWeeks(next);
              setPreviewResult(null);
            }}
            endDate={endDate}
            onEndDateChange={(next) => {
              setEndDate(next);
              setPreviewResult(null);
            }}
            totalSessions={totalSessions}
            onTotalSessionsChange={(next) => {
              setTotalSessions(next);
              setPreviewResult(null);
            }}
          />

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handlePreview}
              disabled={submitting}
              loading={previewing}
              leftIcon={<Eye className="h-4 w-4" />}
            >
              Xem trước & Kiểm tra trùng
            </Button>

            <Button
              variant="primary"
              size="md"
              type="submit"
              loading={submitting}
              disabled={
                !lockedFacilityId ||
                !sportId ||
                !roomId ||
                capacityExceedsRoom ||
                capacityExceedsPrivateLimit
              }
              leftIcon={<Send className="h-4 w-4" />}
            >
              Gửi đề xuất mở lớp
            </Button>
          </div>
        </form>
      </SectionCard>

      <SchedulePreviewPanel previewResult={previewResult} />
    </div>
  );
}
