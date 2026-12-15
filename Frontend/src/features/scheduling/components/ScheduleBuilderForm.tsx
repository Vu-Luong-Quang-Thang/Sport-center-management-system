import { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, CheckCircle2, Clock, Eye, Send, Sparkles, XCircle } from 'lucide-react';
import { AlertBanner, Button, SectionCard } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { catalogApi } from '@/features/catalog/api/catalogApi';
import type { FacilityCoachSummary, RoomItem } from '@/features/catalog/types/catalog';
import { CLASS_TYPE_OPTIONS, TRAINING_LEVEL_OPTIONS } from '@/lib/trainingOptions';
import { schedulingApi } from '../api/schedulingApi';
import {
  DAY_OF_WEEK_OPTIONS,
  type ClassItem,
  type FacilityOption,
  type RoomAvailability,
  type ScheduleEndMode,
  type SchedulePreviewResult,
  type ScheduleType,
  type SportOption,
} from '../types/scheduling';
import {
  formatCenterDate,
  formatCenterTime,
  formatDateOnlyDisplay,
  getDefaultFutureVietnamDate,
  getWeekdayNumberFromDateString,
  toBackendTimeOnly,
} from '../utils/time';

interface ScheduleBuilderFormProps {
  mode: 'manager' | 'coach';
  coachIdFromAuth: string | null;
  sports: SportOption[];
  facilities: FacilityOption[];
  onCreated: (created: ClassItem[]) => void;
}

export function ScheduleBuilderForm({
  mode,
  coachIdFromAuth,
  sports,
  facilities,
  onCreated,
}: ScheduleBuilderFormProps) {
  const activeSports = useMemo(() => sports.filter((s) => s.isActive), [sports]);
  const activeFacilities = useMemo(() => facilities.filter((f) => f.isActive), [facilities]);

  const defaultDate = useMemo(() => getDefaultFutureVietnamDate(mode === 'coach' ? 2 : 1), [mode]);
  const defaultWeekday = useMemo(() => getWeekdayNumberFromDateString(defaultDate) ?? 1, [defaultDate]);

  // Cascading order: Facility -> Sport -> Room & Coach -> Schedule
  const [facilityId, setFacilityId] = useState('');
  const [lockedCoachFacilityId, setLockedCoachFacilityId] = useState<string | null>(null);
  const [sportId, setSportId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [coachId, setCoachId] = useState('');
  const [className, setClassName] = useState('');
  const [classType, setClassType] = useState('group');
  const [scheduleType, setScheduleType] = useState<ScheduleType>('ONE_TIME');
  const [startDate, setStartDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [capacity, setCapacity] = useState(12);
  const [level, setLevel] = useState('all_levels');
  const [endMode, setEndMode] = useState<ScheduleEndMode>('BY_WEEKS');
  const [weeks, setWeeks] = useState(4);
  const [totalSessions, setTotalSessions] = useState(8);
  const [endDate, setEndDate] = useState(() => getDefaultFutureVietnamDate(30));
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([defaultWeekday]);

  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [facilityCoaches, setFacilityCoaches] = useState<FacilityCoachSummary[]>([]);
  const [loadingCoaches, setLoadingCoaches] = useState(false);
  const [qualifiedCoachSportIds, setQualifiedCoachSportIds] = useState<Set<string> | null>(null);

  const [availability, setAvailability] = useState<RoomAvailability | null>(null);
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  const [previewResult, setPreviewResult] = useState<SchedulePreviewResult | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 1. Default Facility (or Coach's locked facility)
  useEffect(() => {
    if (mode === 'coach' && coachIdFromAuth) {
      let active = true;
      catalogApi
        .getCoaches(false)
        .then((list) => {
          if (!active) return;
          const me = list.find((c) => c.coachId === coachIdFromAuth);
          if (me?.facilityId) {
            setLockedCoachFacilityId(me.facilityId);
            setFacilityId(me.facilityId);
          } else if (!facilityId && activeFacilities.length > 0) {
            setFacilityId(activeFacilities[0].id);
          }
        })
        .catch(() => {
          if (active && !facilityId && activeFacilities.length > 0) {
            setFacilityId(activeFacilities[0].id);
          }
        });
      return () => {
        active = false;
      };
    }

    if (!facilityId && activeFacilities.length > 0) {
      setFacilityId(activeFacilities[0].id);
    }
  }, [activeFacilities, coachIdFromAuth, facilityId, mode]);

  // 2. Coach's qualified sports (when in Coach mode)
  useEffect(() => {
    if (mode !== 'coach' || !coachIdFromAuth) {
      setQualifiedCoachSportIds(null);
      return;
    }

    let active = true;
    schedulingApi
      .getCoachSports(coachIdFromAuth, false)
      .then((assignment) => {
        if (!active) return;
        const ids = new Set(assignment.sports.map((s) => s.id));
        setQualifiedCoachSportIds(ids);
        if (ids.size > 0) {
          setSportId((prev) => (prev && ids.has(prev) ? prev : assignment.sports[0].id));
        }
      })
      .catch(() => {
        if (active) setQualifiedCoachSportIds(null);
      });

    return () => {
      active = false;
    };
  }, [coachIdFromAuth, mode]);

  // Default Sport for Manager
  useEffect(() => {
    if (mode === 'manager' && !sportId && activeSports.length > 0) {
      setSportId(activeSports[0].id);
    }
  }, [activeSports, mode, sportId]);

  // 3. Cascading Rooms by Facility + Sport
  useEffect(() => {
    if (!facilityId) {
      setRooms([]);
      setRoomId('');
      return;
    }

    let active = true;
    setLoadingRooms(true);
    catalogApi
      .getFacilityRooms(facilityId, { includeInactive: false, sportId: sportId || undefined })
      .then((list) => {
        if (!active) return;
        setRooms(list);
        setRoomId((prev) => (prev && list.some((r) => r.id === prev) ? prev : list[0]?.id ?? ''));
      })
      .catch(() => {
        if (active) {
          setRooms([]);
          setRoomId('');
        }
      })
      .finally(() => {
        if (active) setLoadingRooms(false);
      });

    return () => {
      active = false;
    };
  }, [facilityId, sportId]);

  // 4. Cascading Coaches by Facility + Sport (Manager mode)
  useEffect(() => {
    if (mode !== 'manager' || !facilityId || !sportId) {
      setFacilityCoaches([]);
      return;
    }

    let active = true;
    setLoadingCoaches(true);
    catalogApi
      .getFacilityCoaches(facilityId, { sportId, includeInactive: false })
      .then((list) => {
        if (!active) return;
        setFacilityCoaches(list);
        setCoachId((prev) =>
          prev && list.some((c) => c.coachId === prev) ? prev : list[0]?.coachId ?? '',
        );
      })
      .catch(() => {
        if (active) {
          setFacilityCoaches([]);
          setCoachId('');
        }
      })
      .finally(() => {
        if (active) setLoadingCoaches(false);
      });

    return () => {
      active = false;
    };
  }, [facilityId, mode, sportId]);

  // 5. Live Room Availability Timeline (06:00–22:00)
  useEffect(() => {
    if (!facilityId || !roomId || !startDate) {
      setAvailability(null);
      return;
    }

    let active = true;
    setLoadingAvailability(true);
    const activeCoachId = mode === 'manager' ? coachId || undefined : coachIdFromAuth || undefined;
    schedulingApi
      .getRoomAvailability(facilityId, roomId, startDate, activeCoachId)
      .then((data) => {
        if (active) setAvailability(data);
      })
      .catch(() => {
        if (active) setAvailability(null);
      })
      .finally(() => {
        if (active) setLoadingAvailability(false);
      });

    return () => {
      active = false;
    };
  }, [coachId, coachIdFromAuth, facilityId, mode, roomId, startDate]);

  const selectedRoom = useMemo(() => rooms.find((r) => r.id === roomId) ?? null, [roomId, rooms]);
  const capacityExceedsRoom = selectedRoom !== null && capacity > selectedRoom.maxCapacity;

  const selectableSports = useMemo(() => {
    if (mode === 'coach' && qualifiedCoachSportIds && qualifiedCoachSportIds.size > 0) {
      return activeSports.filter((s) => qualifiedCoachSportIds.has(s.id));
    }
    return activeSports;
  }, [activeSports, mode, qualifiedCoachSportIds]);

  const handleStartDateChange = (nextDate: string) => {
    setStartDate(nextDate);
    setPreviewResult(null);
    const weekday = getWeekdayNumberFromDateString(nextDate);
    if (weekday !== null) {
      setDaysOfWeek((prev) => (prev.includes(weekday) ? prev : [...prev, weekday]));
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

  const buildPreviewPayload = () => ({
    scheduleType,
    startDate,
    startTime: toBackendTimeOnly(startTime),
    durationMinutes: Number(durationMinutes),
    daysOfWeek: scheduleType === 'RECURRING' ? daysOfWeek : undefined,
    endMode: scheduleType === 'RECURRING' ? endMode : undefined,
    weeks: scheduleType === 'RECURRING' && endMode === 'BY_WEEKS' ? Number(weeks) : undefined,
    endDate: scheduleType === 'RECURRING' && endMode === 'BY_END_DATE' ? endDate : undefined,
    totalSessions: scheduleType === 'RECURRING' && endMode === 'BY_SESSIONS' ? Number(totalSessions) : undefined,
  });

  const handlePreview = async () => {
    setFormError(null);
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
    setSuccessMessage(null);

    if (!facilityId || !sportId) {
      setFormError('Vui lòng chọn Cơ sở tập luyện và Bộ môn.');
      return;
    }
    if (!roomId || !selectedRoom) {
      setFormError('Vui lòng chọn Phòng tập phù hợp.');
      return;
    }
    if (mode === 'manager' && !coachId) {
      setFormError('Vui lòng chọn Huấn luyện viên trực thuộc cơ sở và có chuyên môn phụ trách.');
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
    if (capacityExceedsRoom) {
      setFormError(
        `Sĩ số lớp (${capacity} người) vượt quá sức chứa phòng '${selectedRoom.name}' (tối đa ${selectedRoom.maxCapacity} người).`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const basePayload = {
        sportId,
        facilityId,
        className: className.trim(),
        scheduleType,
        startDate,
        startTime: toBackendTimeOnly(startTime),
        durationMinutes: Number(durationMinutes),
        capacity: Number(capacity),
        level,
        room: selectedRoom.name,
        roomId: selectedRoom.id,
        classType,
        daysOfWeek: scheduleType === 'RECURRING' ? daysOfWeek : undefined,
        endMode: scheduleType === 'RECURRING' ? endMode : undefined,
        weeks: scheduleType === 'RECURRING' && endMode === 'BY_WEEKS' ? Number(weeks) : undefined,
        endDate: scheduleType === 'RECURRING' && endMode === 'BY_END_DATE' ? endDate : undefined,
        totalSessions: scheduleType === 'RECURRING' && endMode === 'BY_SESSIONS' ? Number(totalSessions) : undefined,
      };

      const created =
        mode === 'manager'
          ? await schedulingApi.createClasses({ ...basePayload, coachId })
          : await schedulingApi.proposeClasses(basePayload);

      setSuccessMessage(
        mode === 'manager'
          ? `Đã tạo thành công ${created.length} buổi lớp "${created[0]?.className ?? className}" tại phòng ${selectedRoom.name} (Đã duyệt).`
          : `Đã gửi đề xuất ${created.length} buổi lớp "${created[0]?.className ?? className}" tại phòng ${selectedRoom.name} chờ Quản lý duyệt.`,
      );
      setClassName('');
      setPreviewResult(null);
      onCreated(created);
    } catch (err: unknown) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : mode === 'manager'
            ? 'Tạo lớp học thất bại.'
            : 'Gửi đề xuất mở lớp thất bại.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const startDateWeekday = getWeekdayNumberFromDateString(startDate);
  const startDateWeekdayOption = useMemo(
    () => DAY_OF_WEEK_OPTIONS.find((d) => d.value === startDateWeekday) ?? null,
    [startDateWeekday],
  );
  const startDayNotSelected =
    scheduleType === 'RECURRING' && startDateWeekday !== null && !daysOfWeek.includes(startDateWeekday);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <SectionCard
        className="lg:col-span-7"
        title={mode === 'manager' ? 'Tạo lịch lớp chính thức (Quản lý)' : 'Gửi đề xuất mở lớp (Huấn luyện viên)'}
        subtitle={
          mode === 'manager'
            ? 'Lọc dây chuyền: Cơ sở → Bộ môn → Phòng phù hợp & HLV trực thuộc. Hệ thống tự chặn vượt sức chứa phòng và trùng lịch.'
            : 'HLV chỉ gửi đề xuất mở lớp tại cơ sở trực thuộc và các bộ môn đã được gán chuyên môn (cần hẹn trước tối thiểu 24 giờ).'
        }
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--scms-accent-text)]">
            <Sparkles className="h-3.5 w-3.5" />
            UTC+7 (06:00–22:00)
          </span>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {formError ? <AlertBanner variant="error" title="Không thể lưu lịch lớp" message={formError} /> : null}
          {successMessage ? <AlertBanner variant="success" title="Thành công" message={successMessage} /> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Step 1: Facility FIRST */}
            <div>
              <label htmlFor="builder-facility" className="scms-label mb-1.5">
                1. Cơ sở tập luyện <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="builder-facility"
                value={facilityId}
                disabled={mode === 'coach' && Boolean(lockedCoachFacilityId)}
                onChange={(e) => {
                  setFacilityId(e.target.value);
                  setRoomId('');
                  setCoachId('');
                  setPreviewResult(null);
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
              {mode === 'coach' && lockedCoachFacilityId ? (
                <p className="mt-1 text-[11px] text-[var(--scms-text-muted)]">
                  Tự động khóa theo cơ sở trực thuộc của bạn (1 HLV = 1 cơ sở).
                </p>
              ) : null}
            </div>

            {/* Step 2: Sport */}
            <div>
              <label htmlFor="builder-sport" className="scms-label mb-1.5">
                2. Bộ môn <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="builder-sport"
                value={sportId}
                onChange={(e) => {
                  setSportId(e.target.value);
                  setRoomId('');
                  setCoachId('');
                  setPreviewResult(null);
                }}
                className="scms-select"
              >
                <option value="">-- Chọn bộ môn --</option>
                {selectableSports.map((sport) => (
                  <option key={sport.id} value={sport.id}>
                    {sport.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Step 3: Room (filtered by Facility + Sport, shows maxCapacity!) */}
            <div>
              <label htmlFor="builder-room" className="scms-label mb-1.5">
                3. Phòng tập phù hợp <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="builder-room"
                value={roomId}
                disabled={loadingRooms || rooms.length === 0}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setRoomId(nextId);
                  const found = rooms.find((r) => r.id === nextId);
                  if (found && capacity > found.maxCapacity) {
                    setCapacity(found.maxCapacity);
                  }
                  setPreviewResult(null);
                }}
                className="scms-select"
              >
                {loadingRooms ? (
                  <option value="">Đang tải phòng tập...</option>
                ) : rooms.length === 0 ? (
                  <option value="">Chưa có phòng phù hợp bộ môn này</option>
                ) : (
                  rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (Tối đa {r.maxCapacity} người)
                    </option>
                  ))
                )}
              </select>
              {selectedRoom ? (
                <p className="mt-1 text-[11px] font-medium text-[var(--scms-text-muted)]">
                  Sức chứa phòng: <strong className="text-[var(--scms-text)]">{selectedRoom.maxCapacity} người</strong>
                </p>
              ) : null}
            </div>

            {/* Step 4: Coach (Manager mode only, filtered by Facility + Sport) */}
            {mode === 'manager' ? (
              <div>
                <label htmlFor="builder-coach" className="scms-label mb-1.5">
                  4. Huấn luyện viên phụ trách <span className="text-[var(--scms-danger)]">*</span>
                </label>
                <select
                  id="builder-coach"
                  value={coachId}
                  onChange={(e) => setCoachId(e.target.value)}
                  disabled={loadingCoaches || facilityCoaches.length === 0}
                  className="scms-select"
                >
                  {loadingCoaches ? (
                    <option value="">Đang tải HLV tại cơ sở...</option>
                  ) : facilityCoaches.length === 0 ? (
                    <option value="">Chưa có HLV thuộc cơ sở dạy môn này</option>
                  ) : (
                    facilityCoaches.map((c) => (
                      <option key={c.coachId} value={c.coachId}>
                        {c.fullName}
                        {c.specialty ? ` · ${c.specialty}` : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="builder-class-type" className="scms-label mb-1.5">
                  Loại lớp học
                </label>
                <select
                  id="builder-class-type"
                  value={classType}
                  onChange={(e) => setClassType(e.target.value)}
                  className="scms-select"
                >
                  {CLASS_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label htmlFor="builder-class-name" className="scms-label mb-1.5">
                Tên lớp học <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="builder-class-name"
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="VD: Morning Yoga Flow / Boxing Cơ Bản"
                maxLength={200}
                className="scms-input"
              />
            </div>

            <div>
              <label htmlFor="builder-level" className="scms-label mb-1.5">
                Trình độ lớp (Cố định)
              </label>
              <select
                id="builder-level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="scms-select"
              >
                {TRAINING_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="builder-capacity" className="scms-label mb-1.5">
                Sĩ số tối đa {selectedRoom ? `(1–${selectedRoom.maxCapacity})` : ''}{' '}
                <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="builder-capacity"
                type="number"
                min={1}
                max={selectedRoom?.maxCapacity ?? 500}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className={`scms-input tabular-nums ${capacityExceedsRoom ? 'border-[var(--scms-danger)]' : ''}`}
              />
              {capacityExceedsRoom && selectedRoom ? (
                <p className="mt-1 text-[11px] font-semibold text-[var(--scms-danger-text)]">
                  Vượt sức chứa phòng '{selectedRoom.name}' (tối đa {selectedRoom.maxCapacity} người).
                </p>
              ) : null}
            </div>
          </div>

          {/* Schedule configuration */}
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
                    onClick={() => {
                      setScheduleType(type);
                      setPreviewResult(null);
                    }}
                    className={`rounded-[var(--scms-radius-btn)] px-3 py-1.5 text-xs transition-all ${
                      scheduleType === type
                        ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                        : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface-alt)] hover:text-[var(--scms-text)]'
                    }`}
                  >
                    {type === 'ONE_TIME' ? 'Một buổi' : 'Khóa định kỳ'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="builder-start-date" className="scms-label mb-1.5">
                  Ngày bắt đầu (Buổi 1)
                </label>
                <input
                  id="builder-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="scms-input"
                />
              </div>

              <div>
                <label htmlFor="builder-start-time" className="scms-label mb-1.5">
                  Giờ bắt đầu (UTC+7)
                </label>
                <input
                  id="builder-start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => {
                    setStartTime(e.target.value);
                    setPreviewResult(null);
                  }}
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
                  onChange={(e) => {
                    setDurationMinutes(Number(e.target.value));
                    setPreviewResult(null);
                  }}
                  className="scms-input tabular-nums"
                />
              </div>
            </div>

            {/* Live Room Availability Slots */}
            {selectedRoom && startDate ? (
              <div className="space-y-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--scms-text)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
                    Tình trạng phòng {selectedRoom.name} ngày {formatDateOnlyDisplay(startDate)}
                  </span>
                  {loadingAvailability ? (
                    <span className="text-[11px] text-[var(--scms-text-muted)]">Đang kiểm tra...</span>
                  ) : null}
                </div>

                {availability ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="text-[11px] font-semibold text-[var(--scms-text-muted)]">Giờ trống (bấm để chọn):</span>
                      {availability.freeSlots.length === 0 ? (
                        <span className="text-[11px] font-semibold text-[var(--scms-danger-text)]">Hết khung giờ trống</span>
                      ) : (
                        availability.freeSlots.map((slot) => (
                          <button
                            key={`${slot.startTimeLabel}-${slot.endTimeLabel}`}
                            type="button"
                            onClick={() => {
                              setStartTime(slot.startTimeLabel);
                              setPreviewResult(null);
                            }}
                            className="rounded-md border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--scms-accent-text)] hover:opacity-80"
                          >
                            {slot.startTimeLabel}–{slot.endTimeLabel}
                          </button>
                        ))
                      )}
                    </div>

                    {availability.busySlots.length > 0 ? (
                      <div className="space-y-1 border-t border-[var(--scms-border)] pt-2">
                        <p className="text-[11px] font-semibold text-[var(--scms-danger-text)]">
                          Khung giờ đã kín ({availability.busySlots.length}):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {availability.busySlots.map((busy) => (
                            <span
                              key={busy.classId}
                              className="inline-flex items-center rounded-md border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--scms-danger-text)]"
                            >
                              {busy.startTimeLabel}–{busy.endTimeLabel} · {busy.className}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[var(--scms-accent-text)]">
                        Phòng hiện trống cả ngày (06:00–22:00).
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}

            {scheduleType === 'RECURRING' ? (
              <div className="space-y-3 border-t border-[var(--scms-border)] pt-3">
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
                          onClick={() => toggleDayOfWeek(day.value)}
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
                  {startDayNotSelected && startDateWeekdayOption ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-medium text-[var(--scms-danger-text)]">
                      <span>
                        Ngày bắt đầu ({formatDateOnlyDisplay(startDate)}) là{' '}
                        <strong>{startDateWeekdayOption.fullLabel}</strong> — buổi học đầu tiên phải nằm trong các thứ
                        lặp, hoặc bạn hãy đổi Ngày bắt đầu sang đúng thứ muốn dạy.
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleDayOfWeek(startDateWeekdayOption.value)}
                        className="rounded-md border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] px-2 py-0.5 font-semibold text-[var(--scms-danger-text)] hover:opacity-80"
                      >
                        + Bật {startDateWeekdayOption.shortLabel}
                      </button>
                    </div>
                  ) : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="builder-end-mode" className="scms-label mb-1.5">
                      Cách kết thúc khóa học
                    </label>
                    <select
                      id="builder-end-mode"
                      value={endMode}
                      onChange={(e) => {
                        setEndMode(e.target.value as ScheduleEndMode);
                        setPreviewResult(null);
                      }}
                      className="scms-select"
                    >
                      <option value="BY_WEEKS">Theo số tuần lặp (1–24 tuần)</option>
                      <option value="BY_SESSIONS">Theo tổng số buổi (1–72 buổi)</option>
                      <option value="BY_END_DATE">Theo ngày kết thúc cụ thể</option>
                    </select>
                  </div>

                  {endMode === 'BY_WEEKS' ? (
                    <div>
                      <label htmlFor="builder-weeks" className="scms-label mb-1.5">
                        Số tuần lặp (1–24)
                      </label>
                      <input
                        id="builder-weeks"
                        type="number"
                        min={1}
                        max={24}
                        value={weeks}
                        onChange={(e) => {
                          setWeeks(Number(e.target.value));
                          setPreviewResult(null);
                        }}
                        className="scms-input tabular-nums"
                      />
                    </div>
                  ) : endMode === 'BY_SESSIONS' ? (
                    <div>
                      <label htmlFor="builder-total-sessions" className="scms-label mb-1.5">
                        Tổng số buổi (1–72)
                      </label>
                      <input
                        id="builder-total-sessions"
                        type="number"
                        min={1}
                        max={72}
                        value={totalSessions}
                        onChange={(e) => {
                          setTotalSessions(Number(e.target.value));
                          setPreviewResult(null);
                        }}
                        className="scms-input tabular-nums"
                      />
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="builder-end-date" className="scms-label mb-1.5">
                        Ngày kết thúc khóa học
                      </label>
                      <input
                        id="builder-end-date"
                        type="date"
                        min={startDate}
                        value={endDate}
                        onChange={(e) => {
                          setEndDate(e.target.value);
                          setPreviewResult(null);
                        }}
                        className="scms-input"
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <Button
              variant="secondary"
              size="md"
              onClick={handlePreview}
              disabled={submitting}
              loading={previewing}
              leftIcon={<Eye className="h-4 w-4" />}
            >
              Xem trước lịch học
            </Button>

            <Button
              variant="primary"
              size="md"
              type="submit"
              loading={submitting}
              disabled={capacityExceedsRoom}
              leftIcon={mode === 'manager' ? <CalendarPlus className="h-4 w-4" /> : <Send className="h-4 w-4" />}
            >
              {mode === 'manager' ? 'Tạo lớp chính thức' : 'Gửi đề xuất mở lớp'}
            </Button>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        className="lg:col-span-5"
        title="Kết quả xem trước lịch"
        subtitle="Hiển thị rõ ngày bắt đầu, ngày kết thúc dự kiến và tổng số buổi trước khi lưu."
      >
        {!previewResult ? (
          <div className="rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] px-5 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text-muted)]">
              <Eye className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-bold text-[var(--scms-text)]">Chưa chạy xem trước lịch</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--scms-text-muted)]">
              Chọn phòng, ngày/giờ và bấm{' '}
              <strong className="text-[var(--scms-accent-text)]">Xem trước lịch học</strong> để kiểm tra khung giờ 06:00–22:00 và toàn bộ danh sách buổi sinh ra.
            </p>
          </div>
        ) : !previewResult.isValid ? (
          <div className="space-y-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--scms-danger-text)]">
              <XCircle className="h-4 w-4 shrink-0 text-[var(--scms-danger)]" />
              Lịch không hợp lệ
            </div>
            <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--scms-danger-text)]">
              {previewResult.errors.map((errMsg) => (
                <li key={errMsg}>{errMsg}</li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] p-4">
              <div>
                <p className="text-[11px] font-semibold text-[var(--scms-accent-text)]">Tổng số buổi</p>
                <p className="font-display mt-1 flex items-center gap-1.5 text-2xl font-extrabold tabular-nums text-[var(--scms-text)]">
                  <CheckCircle2 className="h-4 w-4 text-[var(--scms-accent-text)]" />
                  {previewResult.totalSessions} buổi
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[var(--scms-accent-text)]">Ngày kết thúc dự kiến</p>
                <p className="mt-1.5 text-sm font-bold tabular-nums text-[var(--scms-text)]">
                  {formatDateOnlyDisplay(previewResult.calculatedEndDate)}
                </p>
              </div>
            </div>

            <div className="scms-table-wrap max-h-96 overflow-y-auto">
              <table className="scms-table">
                <thead>
                  <tr>
                    <th className="scms-th">Buổi</th>
                    <th className="scms-th">Ngày (UTC+7)</th>
                    <th className="scms-th">Khung giờ</th>
                  </tr>
                </thead>
                <tbody>
                  {previewResult.sessions.map((session) => (
                    <tr key={session.sessionNumber} className="scms-tr">
                      <td className="scms-td font-mono text-xs font-semibold text-[var(--scms-text-muted)]">
                        #{session.sessionNumber}
                      </td>
                      <td className="scms-td font-semibold text-[var(--scms-text)]">
                        {formatCenterDate(session.startAt)}
                      </td>
                      <td className="scms-td">
                        <span className="inline-flex rounded-[var(--scms-radius-btn)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--scms-accent-text)]">
                          {formatCenterTime(session.startAt)} – {formatCenterTime(session.endAt)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
