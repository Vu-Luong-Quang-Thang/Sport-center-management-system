import { useEffect, useMemo, useState } from 'react';
import { Building2, CalendarPlus, Eye, ShieldCheck, Users } from 'lucide-react';
import { AlertBanner, Button, SectionCard } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type {
  ClassItem,
  ClassTypeValue,
  FacilityOption,
  FacilitySportOption,
  RoomOption,
  ScheduleConflictDetail,
  ScheduleEndMode,
  SchedulePreviewRequest,
  SchedulePreviewResult,
  ScheduleType,
  SportCoachOption,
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

interface ManagerCreateClassFormProps {
  facilities: FacilityOption[];
  onCreated: (created: ClassItem[]) => void;
}

export function ManagerCreateClassForm({
  facilities,
  onCreated,
}: ManagerCreateClassFormProps) {
  const activeFacilities = useMemo(() => facilities.filter((f) => f.isActive), [facilities]);
  const defaultDate = useMemo(() => getDefaultFutureVietnamDate(1), []);
  const defaultEndDate = useMemo(() => getDefaultFutureVietnamDate(28), []);
  const defaultWeekday = useMemo(() => getWeekdayNumberFromDateString(defaultDate) ?? 1, [defaultDate]);

  const [facilityId, setFacilityId] = useState('');
  const [sportId, setSportId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [coachId, setCoachId] = useState('');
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

  const [facilitySports, setFacilitySports] = useState<FacilitySportOption[]>([]);
  const [loadingSports, setLoadingSports] = useState(false);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [coaches, setCoaches] = useState<SportCoachOption[]>([]);
  const [loadingCoaches, setLoadingCoaches] = useState(false);

  const [previewResult, setPreviewResult] = useState<SchedulePreviewResult | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitConflicts, setSubmitConflicts] = useState<ScheduleConflictDetail[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Auto-select first active facility once loaded
  useEffect(() => {
    if (!facilityId && activeFacilities.length > 0) {
      setFacilityId(activeFacilities[0].id);
    }
  }, [activeFacilities, facilityId]);

  // Step 1 -> 2: Load sports offered at selected facility
  useEffect(() => {
    if (!facilityId) {
      setFacilitySports([]);
      setSportId('');
      setRooms([]);
      setRoomId('');
      setCoaches([]);
      setCoachId('');
      return;
    }

    let active = true;
    setLoadingSports(true);
    setSportId('');
    setRoomId('');
    setCoachId('');
    setRooms([]);
    setCoaches([]);
    setPreviewResult(null);

    schedulingApi
      .getFacilitySports(facilityId, false)
      .then((res) => {
        if (!active) return;
        const offered = res.sports.filter((s) => s.isOfferedAtFacility && s.sportIsActive);
        setFacilitySports(offered);
        if (offered.length > 0) {
          setSportId(offered[0].sportId);
        }
      })
      .catch(() => {
        if (active) setFacilitySports([]);
      })
      .finally(() => {
        if (active) setLoadingSports(false);
      });

    return () => {
      active = false;
    };
  }, [facilityId]);

  const selectedSport = useMemo(
    () => facilitySports.find((s) => s.sportId === sportId) ?? null,
    [facilitySports, sportId],
  );

  // Enforce sport classType constraint automatically
  useEffect(() => {
    if (!selectedSport) return;
    if (selectedSport.requiresPrivateClass) {
      setClassType('private');
      setCapacity((prev) => Math.min(Math.max(1, prev), 4));
    } else if (!selectedSport.supportsPrivateClass) {
      setClassType('group');
    }
  }, [selectedSport]);

  // Step 2 -> 3 & 4: Load rooms and coaches for (facilityId, sportId)
  useEffect(() => {
    if (!facilityId || !sportId) {
      setRooms([]);
      setRoomId('');
      setCoaches([]);
      setCoachId('');
      return;
    }

    let active = true;
    setLoadingRooms(true);
    setLoadingCoaches(true);
    setRoomId('');
    setCoachId('');
    setPreviewResult(null);

    schedulingApi
      .getFacilityRooms(facilityId, sportId, false)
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

    schedulingApi
      .getFacilityCoaches(facilityId, sportId, false)
      .then((coachList) => {
        if (!active) return;
        const activeCoaches = coachList.filter((c) => c.isActive);
        setCoaches(activeCoaches);
        if (activeCoaches.length > 0) {
          setCoachId(activeCoaches[0].coachId);
        }
      })
      .catch(() => {
        if (active) setCoaches([]);
      })
      .finally(() => {
        if (active) setLoadingCoaches(false);
      });

    return () => {
      active = false;
    };
  }, [facilityId, sportId]);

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
    facilityId: facilityId || undefined,
    roomId: roomId || undefined,
    coachId: coachId || undefined,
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

    if (!facilityId || !sportId || !roomId || !coachId) {
      setFormError('Vui lòng chọn đầy đủ theo thứ tự: Cơ sở → Bộ môn → Phòng tập → Huấn luyện viên.');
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
        `Sĩ số tối đa của lớp (${capacity}) không được vượt quá sức chứa phòng "${selectedRoom.name}" (${selectedRoom.maxCapacity} người).`,
      );
      return;
    }
    if (classType === 'private' && capacity > 4) {
      setFormError('Lớp riêng (1-1 / đặc thù) chỉ cho phép tối đa 4 học viên mỗi buổi.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await schedulingApi.createClasses({
        facilityId,
        sportId,
        roomId,
        coachId,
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
        `Đã tạo thành công ${created.length} buổi lớp "${created[0]?.className ?? className}" ở trạng thái Đã duyệt.`,
      );
      setClassName('');
      setPreviewResult(null);
      onCreated(created);
    } catch (err: unknown) {
      const conflicts = extractScheduleConflicts(err);
      setSubmitConflicts(conflicts);
      setFormError(err instanceof ApiError ? err.message : 'Tạo lớp học thất bại.');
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
        title="Tạo lớp học chính thức (Quản lý)"
        subtitle="Chọn theo đúng thứ tự: Cơ sở → Bộ môn tại cơ sở → Phòng tập → HLV trực thuộc & chuyên môn. Lớp tạo sẽ được duyệt ngay."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-3 py-1 text-[11px] font-bold text-[var(--scms-accent-text)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Quản lý · Duyệt ngay
          </span>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {formError ? (
            <AlertBanner variant="error" title="Không thể tạo lớp học" message={formError} />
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
            <AlertBanner variant="success" title="Tạo lớp thành công" message={successMessage} />
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            {/* 1. Facility FIRST */}
            <div>
              <label htmlFor="mgr-facility" className="scms-label mb-1.5 flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
                1. Cơ sở tập luyện <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="mgr-facility"
                value={facilityId}
                onChange={(e) => {
                  setFacilityId(e.target.value);
                  setFormError(null);
                  setSubmitConflicts([]);
                }}
                className="scms-select"
              >
                <option value="">-- Chọn cơ sở --</option>
                {activeFacilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Sport filtered by Facility */}
            <div>
              <label htmlFor="mgr-sport" className="scms-label mb-1.5">
                2. Bộ môn tại cơ sở <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="mgr-sport"
                value={sportId}
                disabled={!facilityId || loadingSports || facilitySports.length === 0}
                onChange={(e) => {
                  setSportId(e.target.value);
                  setFormError(null);
                  setSubmitConflicts([]);
                }}
                className="scms-select"
              >
                {!facilityId ? (
                  <option value="">Chọn cơ sở trước...</option>
                ) : loadingSports ? (
                  <option value="">Đang tải bộ môn của cơ sở...</option>
                ) : facilitySports.length === 0 ? (
                  <option value="">Cơ sở chưa đăng ký bộ môn nào</option>
                ) : (
                  facilitySports.map((s) => (
                    <option key={s.sportId} value={s.sportId}>
                      {s.sportName}
                      {s.requiresPrivateClass ? ' (Bắt buộc lớp riêng)' : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* 3. Room filtered by Facility + Sport */}
            <div>
              <label htmlFor="mgr-room" className="scms-label mb-1.5">
                3. Phòng tập <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="mgr-room"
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
                  <option value="">Đang tải phòng phù hợp...</option>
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

            {/* 4. Coach filtered by Facility + Sport */}
            <div>
              <label htmlFor="mgr-coach" className="scms-label mb-1.5 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[var(--scms-info-text)]" />
                4. Huấn luyện viên <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="mgr-coach"
                value={coachId}
                disabled={!sportId || loadingCoaches || coaches.length === 0}
                onChange={(e) => {
                  setCoachId(e.target.value);
                  setPreviewResult(null);
                  setFormError(null);
                  setSubmitConflicts([]);
                }}
                className="scms-select"
              >
                {!sportId ? (
                  <option value="">Chọn bộ môn trước...</option>
                ) : loadingCoaches ? (
                  <option value="">Đang tải HLV cơ sở & chuyên môn...</option>
                ) : coaches.length === 0 ? (
                  <option value="">Chưa có HLV thuộc cơ sở dạy môn này</option>
                ) : (
                  coaches.map((c) => (
                    <option key={c.coachId} value={c.coachId}>
                      {c.fullName}
                      {c.specialty ? ` · ${c.specialty}` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Class Name */}
            <div className="sm:col-span-2">
              <label htmlFor="mgr-class-name" className="scms-label mb-1.5">
                Tên lớp học <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="mgr-class-name"
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="VD: Morning Yoga Flow / Boxing Cơ Bản"
                maxLength={200}
                className="scms-input"
              />
            </div>

            {/* Class Type (only shown when sport supports multiple class types) */}
            {canChooseClassType ? (
              <div>
                <label htmlFor="mgr-class-type" className="scms-label mb-1.5">
                  Hình thức lớp
                </label>
                <select
                  id="mgr-class-type"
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
                {selectedSport?.requiresPrivateClass ? (
                  <p className="mt-1 text-[11px] text-[var(--scms-info-text)]">
                    Bộ môn đặc thù bắt buộc mở lớp riêng (tối đa 4 học viên).
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Standardized Level <select> */}
            <div className={canChooseClassType ? '' : 'sm:col-span-2'}>
              <label htmlFor="mgr-level" className="scms-label mb-1.5">
                Trình độ <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="mgr-level"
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
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="mgr-capacity" className="scms-label">
                  Sĩ số tối đa <span className="text-[var(--scms-danger)]">*</span>
                </label>
                {selectedRoom ? (
                  <span className="rounded-full border border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--scms-info-text)] tabular-nums">
                    Sức chứa phòng "{selectedRoom.name}": {selectedRoom.maxCapacity} người
                  </span>
                ) : null}
              </div>
              <input
                id="mgr-capacity"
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
                  Không thể tạo lớp {capacity} người trong phòng "{selectedRoom.name}" có sức chứa tối đa {selectedRoom.maxCapacity} người.
                </p>
              ) : capacityExceedsPrivateLimit ? (
                <p className="mt-1.5 text-xs font-semibold text-[var(--scms-danger-text)]">
                  Lớp riêng (1-1 / đặc thù) chỉ cho phép tối đa 4 học viên.
                </p>
              ) : null}
            </div>
          </div>

          {/* Room Availability Timeline */}
          <RoomAvailabilityTimeline
            facilityId={facilityId}
            roomId={roomId}
            date={startDate}
            coachId={coachId || undefined}
            selectedStartTime={startTime}
            selectedDurationMinutes={durationMinutes}
            onSelectStartTime={(timeStr) => {
              setStartTime(timeStr);
              setPreviewResult(null);
            }}
          />

          {/* Schedule Configuration (3 end modes) */}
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
                !facilityId ||
                !sportId ||
                !roomId ||
                !coachId ||
                capacityExceedsRoom ||
                capacityExceedsPrivateLimit
              }
              leftIcon={<CalendarPlus className="h-4 w-4" />}
            >
              Tạo lớp chính thức
            </Button>
          </div>
        </form>
      </SectionCard>

      <SchedulePreviewPanel previewResult={previewResult} />
    </div>
  );
}
