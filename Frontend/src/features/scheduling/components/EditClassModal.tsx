import { useEffect, useMemo, useState } from 'react';
import { Clock, Save } from 'lucide-react';
import { AlertBanner, Button, ModalDialog } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { catalogApi } from '@/features/catalog/api/catalogApi';
import type { FacilityCoachSummary, RoomItem } from '@/features/catalog/types/catalog';
import { normalizeOptionValue, TRAINING_LEVEL_OPTIONS } from '@/lib/trainingOptions';
import { schedulingApi } from '../api/schedulingApi';
import type {
  ClassItem,
  FacilityOption,
  RoomAvailability,
  SportOption,
} from '../types/scheduling';
import {
  formatDateOnlyDisplay,
  splitIsoToVietnamInputs,
  toVietnamDateTimeOffset,
} from '../utils/time';

interface EditClassModalProps {
  item: ClassItem | null;
  sports: SportOption[];
  facilities: FacilityOption[];
  onClose: () => void;
  onSaved: (updated: ClassItem, message: string) => void;
}

export function EditClassModal({
  item,
  sports,
  facilities,
  onClose,
  onSaved,
}: EditClassModalProps) {
  const [facilityId, setFacilityId] = useState('');
  const [sportId, setSportId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [coachId, setCoachId] = useState('');
  const [className, setClassName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('08:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [capacity, setCapacity] = useState(15);
  const [level, setLevel] = useState('all_levels');
  const [reason, setReason] = useState('');

  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [coaches, setCoaches] = useState<FacilityCoachSummary[]>([]);
  const [loadingCoaches, setLoadingCoaches] = useState(false);
  const [availability, setAvailability] = useState<RoomAvailability | null>(null);
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectableFacilities = useMemo(
    () => facilities.filter((f) => f.isActive || f.id === item?.facilityId),
    [facilities, item?.facilityId],
  );

  const selectableSports = useMemo(
    () => sports.filter((s) => s.isActive || s.id === item?.sportId),
    [sports, item?.sportId],
  );

  useEffect(() => {
    if (!item) return;
    const { date: d, time: t } = splitIsoToVietnamInputs(item.scheduleTime);
    setFacilityId(item.facilityId ?? '');
    setSportId(item.sportId ?? '');
    setRoomId(item.roomId ?? '');
    setCoachId(item.coachId ?? '');
    setClassName(item.className);
    setDate(d);
    setTime(t);
    setDurationMinutes(item.durationMinutes);
    setCapacity(item.capacity);
    setLevel(normalizeOptionValue(item.level, TRAINING_LEVEL_OPTIONS) || 'all_levels');
    setReason('');
    setError(null);
  }, [item]);

  // Cascading Rooms by Facility + Sport
  useEffect(() => {
    if (!item || !facilityId) {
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
        setRoomId((prev) => {
          if (prev && list.some((r) => r.id === prev)) return prev;
          if (item.room) {
            const byName = list.find(
              (r) => r.name.trim().toLowerCase() === item.room!.trim().toLowerCase(),
            );
            if (byName) return byName.id;
          }
          return list[0]?.id ?? '';
        });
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
  }, [facilityId, item, sportId]);

  // Cascading Coaches by Facility + Sport
  useEffect(() => {
    if (!item || !facilityId) {
      setCoaches([]);
      setCoachId('');
      return;
    }

    let active = true;
    setLoadingCoaches(true);
    catalogApi
      .getFacilityCoaches(facilityId, { sportId: sportId || undefined, includeInactive: false })
      .then((list) => {
        if (!active) return;
        setCoaches(list);
        setCoachId((prev) =>
          prev && list.some((c) => c.coachId === prev) ? prev : (list[0]?.coachId ?? ''),
        );
      })
      .catch(() => {
        if (active) {
          setCoaches([]);
          setCoachId('');
        }
      })
      .finally(() => {
        if (active) setLoadingCoaches(false);
      });

    return () => {
      active = false;
    };
  }, [facilityId, item, sportId]);

  // Live Room Availability for selected date
  useEffect(() => {
    if (!item || !facilityId || !roomId || !date) {
      setAvailability(null);
      return;
    }

    let active = true;
    setLoadingAvailability(true);
    schedulingApi
      .getRoomAvailability(facilityId, roomId, date, coachId || undefined)
      .then((res) => {
        if (active) setAvailability(res);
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
  }, [coachId, date, facilityId, item, roomId]);

  const selectedRoom = useMemo(() => rooms.find((r) => r.id === roomId) ?? null, [roomId, rooms]);
  const capacityExceedsRoom = selectedRoom !== null && capacity > selectedRoom.maxCapacity;

  const otherBusySlots = useMemo(() => {
    if (!availability || !item) return [];
    return availability.busySlots.filter((busy) => busy.classId !== item.id);
  }, [availability, item]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!item) return;
    setError(null);

    if (!facilityId || !sportId) {
      setError('Vui lòng chọn đầy đủ Cơ sở tập luyện và Bộ môn.');
      return;
    }
    if (!roomId || !selectedRoom) {
      setError('Vui lòng chọn Phòng tập phù hợp với cơ sở và bộ môn.');
      return;
    }
    if (!coachId) {
      setError('Vui lòng chọn Huấn luyện viên phụ trách thuộc cơ sở và bộ môn này.');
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
    if (capacityExceedsRoom) {
      setError(
        `Sĩ số lớp (${capacity}) không được vượt quá sức chứa tối đa của phòng ${selectedRoom.name} (${selectedRoom.maxCapacity} người).`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = await schedulingApi.updateClass(item.id, {
        sportId,
        facilityId,
        coachId,
        className: className.trim(),
        scheduleTime: toVietnamDateTimeOffset(date, time),
        durationMinutes: Number(durationMinutes),
        capacity: Number(capacity),
        level: level || 'all_levels',
        room: selectedRoom.name,
        roomId: selectedRoom.id,
        reason: reason.trim() || null,
      });
      onSaved(updated, `Đã cập nhật lịch lớp "${updated.className}" thành công.`);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Cập nhật lớp học thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={item !== null}
      onClose={submitting ? () => {} : onClose}
      title={item?.className ?? 'Cập nhật lớp học'}
      subtitle="Cập nhật thông tin hoặc dời lịch lớp học (UTC+7). Ràng buộc phòng tập, sức chứa và trùng lịch áp dụng đồng nhất như lúc tạo lớp."
      maxWidth="2xl"
    >
      {item ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? <AlertBanner variant="error" title="Không thể cập nhật lớp" message={error} /> : null}

          <div className="grid gap-4 sm:grid-cols-2">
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

            <div>
              <label htmlFor="edit-class-facility" className="scms-label mb-1.5">
                1. Cơ sở tập luyện <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="edit-class-facility"
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
                className="scms-select"
              >
                <option value="">-- Chọn cơ sở --</option>
                {selectableFacilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                    {!f.isActive ? ' (Ngừng hoạt động)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="edit-class-sport" className="scms-label mb-1.5">
                2. Bộ môn <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="edit-class-sport"
                value={sportId}
                onChange={(e) => setSportId(e.target.value)}
                className="scms-select"
              >
                <option value="">-- Chọn bộ môn --</option>
                {selectableSports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {!s.isActive ? ' (Ngừng hoạt động)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="edit-class-room" className="scms-label mb-1.5">
                3. Phòng tập phù hợp <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="edit-class-room"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                disabled={loadingRooms || rooms.length === 0}
                className="scms-select"
              >
                {loadingRooms ? (
                  <option value="">Đang tải phòng tập...</option>
                ) : rooms.length === 0 ? (
                  <option value="">Không có phòng phù hợp cho bộ môn này</option>
                ) : (
                  rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (Tối đa {r.maxCapacity} người)
                    </option>
                  ))
                )}
              </select>
              {selectedRoom ? (
                <p className="mt-1 text-[11px] text-[var(--scms-text-muted)]">
                  Sức chứa phòng: <strong className="text-[var(--scms-text)]">{selectedRoom.maxCapacity} người</strong>
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="edit-class-coach" className="scms-label mb-1.5">
                4. HLV phụ trách <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="edit-class-coach"
                value={coachId}
                onChange={(e) => setCoachId(e.target.value)}
                disabled={loadingCoaches || coaches.length === 0}
                className="scms-select"
              >
                {loadingCoaches ? (
                  <option value="">Đang tải HLV chuyên môn...</option>
                ) : coaches.length === 0 ? (
                  <option value="">Chưa có HLV thuộc cơ sở & bộ môn này</option>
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

            {/* Live Room Availability */}
            {selectedRoom && date ? (
              <div className="space-y-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--scms-text)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
                    Tình trạng phòng {selectedRoom.name} ngày {formatDateOnlyDisplay(date)}
                  </span>
                  {loadingAvailability ? (
                    <span className="text-[11px] text-[var(--scms-text-muted)]">Đang kiểm tra...</span>
                  ) : null}
                </div>

                {availability ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[var(--scms-text-muted)]">
                        Giờ trống (bấm để chọn):
                      </span>
                      {availability.freeSlots.length === 0 ? (
                        <span className="text-[11px] font-semibold text-[var(--scms-danger-text)]">
                          Hết khung giờ trống
                        </span>
                      ) : (
                        availability.freeSlots.map((slot) => (
                          <button
                            key={`${slot.startTimeLabel}-${slot.endTimeLabel}`}
                            type="button"
                            onClick={() => setTime(slot.startTimeLabel)}
                            className="rounded-md border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--scms-accent-text)] hover:opacity-80"
                          >
                            {slot.startTimeLabel}–{slot.endTimeLabel}
                          </button>
                        ))
                      )}
                    </div>

                    {otherBusySlots.length > 0 ? (
                      <div className="space-y-1 border-t border-[var(--scms-border)] pt-2">
                        <p className="text-[11px] font-semibold text-[var(--scms-danger-text)]">
                          Khung giờ đã có lớp khác ({otherBusySlots.length}):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {otherBusySlots.map((busy) => (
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
                        Không có lớp khác trùng trong phòng vào ngày này (06:00–22:00).
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}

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
                Sĩ số tối đa ({Math.max(1, item.currentEnrolled)}–{selectedRoom?.maxCapacity ?? 100})
              </label>
              <input
                id="edit-class-capacity"
                type="number"
                min={Math.max(1, item.currentEnrolled)}
                max={selectedRoom?.maxCapacity ?? 100}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className={`scms-input tabular-nums ${
                  capacityExceedsRoom ? 'border-[var(--scms-danger)] focus:border-[var(--scms-danger)]' : ''
                }`}
              />
              {capacityExceedsRoom ? (
                <p className="mt-1 text-[11px] font-semibold text-[var(--scms-danger-text)]">
                  Vượt sức chứa phòng {selectedRoom.name} (tối đa {selectedRoom.maxCapacity} người).
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="edit-class-level" className="scms-label mb-1.5">
                Trình độ lớp (Cố định)
              </label>
              <select
                id="edit-class-level"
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
              <label htmlFor="edit-class-reason" className="scms-label mb-1.5">
                Lý do dời lịch / cập nhật
              </label>
              <input
                id="edit-class-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Gửi kèm trong thông báo tới học viên & HLV..."
                maxLength={250}
                className="scms-input"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--scms-border)] pt-4">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
              Đóng
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={submitting}
              disabled={capacityExceedsRoom || !roomId || !coachId}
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
