import { useEffect, useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { AlertBanner, Button, ModalDialog } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type {
  ClassItem,
  ClassTypeValue,
  FacilityOption,
  FacilitySportOption,
  RoomOption,
  ScheduleConflictDetail,
  SportCoachOption,
  SportOption,
} from '../types/scheduling';
import {
  CLASS_LEVEL_OPTIONS,
  CLASS_TYPE_OPTIONS,
  extractScheduleConflicts,
  getRoomTypeLabel,
  normalizeClassLevelValue,
} from '../utils/levels';
import { splitIsoToVietnamInputs, toVietnamDateTimeOffset } from '../utils/time';
import { RoomAvailabilityTimeline } from './RoomAvailabilityTimeline';

interface EditClassModalProps {
  item: ClassItem | null;
  sports: SportOption[];
  facilities: FacilityOption[];
  onClose: () => void;
  onSaved: (updated: ClassItem, message: string) => void;
}

export function EditClassModal({
  item,
  facilities,
  onClose,
  onSaved,
}: EditClassModalProps) {
  const [facilityId, setFacilityId] = useState('');
  const [sportId, setSportId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [coachId, setCoachId] = useState('');
  const [classType, setClassType] = useState<ClassTypeValue>('group');
  const [className, setClassName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('08:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [capacity, setCapacity] = useState(15);
  const [level, setLevel] = useState('all_levels');
  const [reason, setReason] = useState('');

  const [facilitySports, setFacilitySports] = useState<FacilitySportOption[]>([]);
  const [loadingSports, setLoadingSports] = useState(false);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [coaches, setCoaches] = useState<SportCoachOption[]>([]);
  const [loadingCoaches, setLoadingCoaches] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<ScheduleConflictDetail[]>([]);

  useEffect(() => {
    if (!item) return;
    const { date: d, time: t } = splitIsoToVietnamInputs(item.scheduleTime);
    setFacilityId(item.facilityId ?? '');
    setSportId(item.sportId ?? '');
    setRoomId(item.roomId ?? '');
    setCoachId(item.coachId ?? '');
    setClassType(item.classType?.toLowerCase() === 'private' ? 'private' : 'group');
    setClassName(item.className);
    setDate(d);
    setTime(t);
    setDurationMinutes(item.durationMinutes);
    setCapacity(item.configuredCapacity ?? item.capacity);
    setLevel(normalizeClassLevelValue(item.level) || 'all_levels');
    setReason('');
    setError(null);
    setConflicts([]);
  }, [item]);

  // Facility -> Sports
  useEffect(() => {
    if (!item || !facilityId) {
      setFacilitySports([]);
      return;
    }

    let active = true;
    setLoadingSports(true);

    schedulingApi
      .getFacilitySports(facilityId, true)
      .then((res) => {
        if (!active) return;
        const isSameFacility = facilityId === (item.facilityId ?? '');
        const offered = res.sports.filter(
          (s) => (s.isOfferedAtFacility && s.sportIsActive) || (isSameFacility && s.sportId === item.sportId),
        );
        setFacilitySports(offered);
        setSportId((prev) =>
          prev && offered.some((s) => s.sportId === prev)
            ? prev
            : offered[0]?.sportId ?? '',
        );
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
  }, [facilityId, item]);

  const selectedSport = useMemo(
    () => facilitySports.find((s) => s.sportId === sportId) ?? null,
    [facilitySports, sportId],
  );

  useEffect(() => {
    if (!selectedSport) return;
    if (selectedSport.requiresPrivateClass) {
      setClassType('private');
      const minEnrolled = item?.currentEnrolled ?? 0;
      if (minEnrolled <= 4) {
        setCapacity((prev) => Math.min(Math.max(Math.max(1, minEnrolled), prev), 4));
      }
    } else if (!selectedSport.supportsPrivateClass) {
      setClassType('group');
    }
  }, [item?.currentEnrolled, selectedSport]);

  // (Facility, Sport) -> Rooms & Coaches
  useEffect(() => {
    if (!item || !facilityId || !sportId) {
      setRooms([]);
      setCoaches([]);
      return;
    }

    let active = true;
    const isSameFacilityAndSport =
      facilityId === (item.facilityId ?? '') && sportId === (item.sportId ?? '');
    setLoadingRooms(true);
    setLoadingCoaches(true);

    schedulingApi
      .getFacilityRooms(facilityId, sportId, true)
      .then((roomList) => {
        if (!active) return;
        const validRooms = roomList.filter(
          (r) => r.isActive || (isSameFacilityAndSport && r.id === item.roomId),
        );
        setRooms(validRooms);
        setRoomId((prev) =>
          prev && validRooms.some((r) => r.id === prev) ? prev : validRooms[0]?.id ?? '',
        );
      })
      .catch(() => {
        if (active) setRooms([]);
      })
      .finally(() => {
        if (active) setLoadingRooms(false);
      });

    schedulingApi
      .getFacilityCoaches(facilityId, sportId, true)
      .then((coachList) => {
        if (!active) return;
        const validCoaches = coachList.filter(
          (c) => c.isActive || (isSameFacilityAndSport && c.coachId === item.coachId),
        );
        setCoaches(validCoaches);
        setCoachId((prev) =>
          prev && validCoaches.some((c) => c.coachId === prev)
            ? prev
            : validCoaches[0]?.coachId ?? '',
        );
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
  }, [facilityId, item, sportId]);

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
  const capacityBelowEnrolled = item !== null && capacity < item.currentEnrolled;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!item) return;
    setError(null);
    setConflicts([]);

    if (!facilityId || !sportId || !coachId || !roomId) {
      setError('Vui lòng chọn đầy đủ Cơ sở, Bộ môn, Phòng tập và Huấn luyện viên.');
      return;
    }
    if (className.trim().length === 0) {
      setError('Vui lòng nhập tên lớp học.');
      return;
    }
    if (!date || !time) {
      setError('Vui lòng chọn ngày và giờ bắt đầu.');
      return;
    }
    if (capacity < item.currentEnrolled) {
      setError(`Sĩ số tối đa không được nhỏ hơn số học viên đã đặt (${item.currentEnrolled}).`);
      return;
    }
    if (selectedRoom && capacity > selectedRoom.maxCapacity) {
      setError(
        `Sĩ số tối đa (${capacity}) vượt quá sức chứa phòng "${selectedRoom.name}" (${selectedRoom.maxCapacity} người).`,
      );
      return;
    }
    if (classType === 'private' && capacity > 4) {
      setError('Lớp riêng (1-1 / đặc thù) chỉ cho phép tối đa 4 học viên.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await schedulingApi.updateClass(item.id, {
        facilityId,
        sportId,
        roomId,
        coachId,
        classType,
        className: className.trim(),
        scheduleTime: toVietnamDateTimeOffset(date, time),
        durationMinutes: Number(durationMinutes),
        capacity: Number(capacity),
        level,
        room: selectedRoom?.name ?? item.room ?? null,
        reason: reason.trim() || null,
      });
      onSaved(updated, `Đã cập nhật lịch lớp "${updated.className}" thành công.`);
    } catch (err: unknown) {
      setConflicts(extractScheduleConflicts(err));
      setError(err instanceof ApiError ? err.message : 'Cập nhật lớp học thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const canChooseClassType =
    Boolean(selectedSport?.supportsPrivateClass && !selectedSport?.requiresPrivateClass);

  return (
    <ModalDialog
      open={item !== null}
      onClose={submitting ? () => {} : onClose}
      title={item?.className ?? 'Cập nhật lớp học'}
      subtitle="Cập nhật thông tin hoặc dời lịch lớp học (UTC+7)."
      maxWidth="2xl"
    >
      {item ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? <AlertBanner variant="error" title="Không thể cập nhật lớp" message={error} /> : null}

          {conflicts.length > 0 ? (
            <div className="space-y-1 rounded-[var(--scms-radius-card)] border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] p-3">
              <p className="text-xs font-bold text-[var(--scms-danger-text)]">Chi tiết trùng lịch:</p>
              <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-[var(--scms-danger-text)]">
                {conflicts.map((c, idx) => (
                  <li key={`${c.conflictingClassId}-${idx}`}>{c.message}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            {/* 1. Facility */}
            <div>
              <label htmlFor="edit-class-facility" className="scms-label mb-1.5">
                1. Cơ sở <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="edit-class-facility"
                value={facilityId}
                onChange={(e) => {
                  setFacilityId(e.target.value);
                  setSportId('');
                  setRoomId('');
                  setCoachId('');
                }}
                className="scms-select"
              >
                <option value="">-- Chọn cơ sở --</option>
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                    {!f.isActive ? ' (Ngừng hoạt động)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Sport */}
            <div>
              <label htmlFor="edit-class-sport" className="scms-label mb-1.5">
                2. Bộ môn <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="edit-class-sport"
                value={sportId}
                disabled={!facilityId || loadingSports}
                onChange={(e) => {
                  setSportId(e.target.value);
                  setRoomId('');
                  setCoachId('');
                }}
                className="scms-select"
              >
                {loadingSports ? (
                  <option value="">Đang tải bộ môn...</option>
                ) : facilitySports.length === 0 ? (
                  <option value="">Cơ sở chưa có bộ môn</option>
                ) : (
                  facilitySports.map((s) => (
                    <option key={s.sportId} value={s.sportId}>
                      {s.sportName}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* 3. Room */}
            <div>
              <label htmlFor="edit-class-room" className="scms-label mb-1.5">
                3. Phòng tập <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="edit-class-room"
                value={roomId}
                disabled={!sportId || loadingRooms}
                onChange={(e) => setRoomId(e.target.value)}
                className="scms-select"
              >
                {loadingRooms ? (
                  <option value="">Đang tải phòng...</option>
                ) : rooms.length === 0 ? (
                  <option value="">Chưa có phòng phù hợp</option>
                ) : (
                  rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} · Tối đa {r.maxCapacity} người ({getRoomTypeLabel(r.roomType)})
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* 4. Coach */}
            <div>
              <label htmlFor="edit-class-coach" className="scms-label mb-1.5">
                4. HLV phụ trách <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="edit-class-coach"
                value={coachId}
                disabled={!sportId || loadingCoaches || coaches.length === 0}
                onChange={(e) => setCoachId(e.target.value)}
                className="scms-select"
              >
                {loadingCoaches ? (
                  <option value="">Đang tải HLV...</option>
                ) : coaches.length === 0 ? (
                  <option value="">Chưa có HLV phù hợp</option>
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

            <div className="sm:col-span-2">
              <label htmlFor="edit-class-name" className="scms-label mb-1.5">
                Tên lớp học <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="edit-class-name"
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                maxLength={200}
                className="scms-input"
              />
            </div>

            {canChooseClassType ? (
              <div>
                <label htmlFor="edit-class-type" className="scms-label mb-1.5">
                  Hình thức lớp
                </label>
                <select
                  id="edit-class-type"
                  value={classType}
                  onChange={(e) => {
                    const nextType = e.target.value as ClassTypeValue;
                    setClassType(nextType);
                    const minEnrolled = item?.currentEnrolled ?? 0;
                    if (nextType === 'private' && minEnrolled <= 4) {
                      setCapacity((prev) => Math.min(Math.max(Math.max(1, minEnrolled), prev), 4));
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

            <div className={canChooseClassType ? '' : 'sm:col-span-2'}>
              <label htmlFor="edit-class-level" className="scms-label mb-1.5">
                Trình độ
              </label>
              <select
                id="edit-class-level"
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

            <div>
              <label htmlFor="edit-class-date" className="scms-label mb-1.5">
                Ngày học mới (UTC+7) <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="edit-class-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="scms-input"
              />
            </div>

            <div>
              <label htmlFor="edit-class-time" className="scms-label mb-1.5">
                Giờ bắt đầu (06:00–22:00) <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="edit-class-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="scms-input"
              />
            </div>

            <div>
              <label htmlFor="edit-class-duration" className="scms-label mb-1.5">
                Thời lượng (30–180 phút)
              </label>
              <input
                id="edit-class-duration"
                type="number"
                min={30}
                max={180}
                step={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="scms-input tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="edit-class-capacity" className="scms-label mb-1.5">
                Sĩ số tối đa ({Math.max(1, item.currentEnrolled)}–{maxAllowedCapacity})
              </label>
              <input
                id="edit-class-capacity"
                type="number"
                min={Math.max(1, item.currentEnrolled)}
                max={maxAllowedCapacity}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className={`scms-input tabular-nums ${
                  capacityExceedsRoom || capacityExceedsPrivateLimit || capacityBelowEnrolled
                    ? 'border-[var(--scms-danger)] ring-1 ring-[var(--scms-danger)]'
                    : ''
                }`}
              />
              {capacityExceedsRoom && selectedRoom ? (
                <p className="mt-1 text-[11px] font-semibold text-[var(--scms-danger-text)]">
                  Vượt sức chứa phòng ({selectedRoom.maxCapacity} người).
                </p>
              ) : null}
              {capacityExceedsPrivateLimit ? (
                <p className="mt-1 text-[11px] font-semibold text-[var(--scms-danger-text)]">
                  Lớp riêng (1-1 / đặc thù) chỉ cho phép tối đa 4 học viên mỗi buổi.
                </p>
              ) : null}
              {capacityBelowEnrolled && item ? (
                <p className="mt-1 text-[11px] font-semibold text-[var(--scms-danger-text)]">
                  Sĩ số tối đa không được nhỏ hơn số học viên đã đặt ({item.currentEnrolled}).
                </p>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-class-reason" className="scms-label mb-1.5">
                Lý do dời lịch / cập nhật
              </label>
              <input
                id="edit-class-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Gửi kèm trong thông báo tới học viên & HLV"
                className="scms-input"
              />
            </div>
          </div>

          <RoomAvailabilityTimeline
            facilityId={facilityId}
            roomId={roomId}
            date={date}
            coachId={coachId || undefined}
            excludeClassId={item.id}
            selectedStartTime={time}
            selectedDurationMinutes={durationMinutes}
            onSelectStartTime={(nextTime) => setTime(nextTime)}
          />

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--scms-border)] pt-4">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
              Đóng
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
              loading={submitting}
              disabled={
                !facilityId ||
                !sportId ||
                !roomId ||
                !coachId ||
                capacityExceedsRoom ||
                capacityExceedsPrivateLimit ||
                capacityBelowEnrolled
              }
              leftIcon={<Save className="h-3.5 w-3.5" />}
            >
              Lưu thay đổi
            </Button>
          </div>
        </form>
      ) : null}
    </ModalDialog>
  );
}
