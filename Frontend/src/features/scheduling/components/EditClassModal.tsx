import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { AlertBanner, Button, ModalDialog } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import {
  CLASS_LEVEL_SUGGESTIONS,
  type ClassItem,
  type FacilityOption,
  type SportCoachOption,
  type SportOption,
} from '../types/scheduling';
import { splitIsoToVietnamInputs, toVietnamDateTimeOffset } from '../utils/time';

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
  const [sportId, setSportId] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [coachId, setCoachId] = useState('');
  const [className, setClassName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('08:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [capacity, setCapacity] = useState(15);
  const [level, setLevel] = useState('');
  const [room, setRoom] = useState('');
  const [reason, setReason] = useState('');

  const [coaches, setCoaches] = useState<SportCoachOption[]>([]);
  const [loadingCoaches, setLoadingCoaches] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    const { date: d, time: t } = splitIsoToVietnamInputs(item.scheduleTime);
    setSportId(item.sportId ?? '');
    setFacilityId(item.facilityId ?? '');
    setCoachId(item.coachId ?? '');
    setClassName(item.className);
    setDate(d);
    setTime(t);
    setDurationMinutes(item.durationMinutes);
    setCapacity(item.capacity);
    setLevel(item.level ?? '');
    setRoom(item.room ?? '');
    setReason('');
    setError(null);
  }, [item]);

  useEffect(() => {
    if (!item || !sportId) {
      setCoaches([]);
      return;
    }

    let active = true;
    setLoadingCoaches(true);

    schedulingApi
      .getSportCoaches(sportId, true)
      .then((list) => {
        if (!active) return;
        const activeCoaches = list.filter((c) => c.isActive || c.coachId === item.coachId);
        setCoaches(activeCoaches);
        setCoachId((prev) =>
          prev && activeCoaches.some((c) => c.coachId === prev)
            ? prev
            : activeCoaches[0]?.coachId ?? '',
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
  }, [item, sportId]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!item) return;
    setError(null);

    if (!sportId || !facilityId || !coachId) {
      setError('Vui lòng chọn đầy đủ Bộ môn, Cơ sở và Huấn luyện viên có chuyên môn.');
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
        level: level.trim() || null,
        room: room.trim() || null,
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
      subtitle="Cập nhật thông tin hoặc dời lịch lớp học (UTC+7)."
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
              <label htmlFor="edit-class-sport" className="scms-label mb-1.5">
                Bộ môn <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="edit-class-sport"
                value={sportId}
                onChange={(e) => setSportId(e.target.value)}
                className="scms-select"
              >
                <option value="">-- Chọn bộ môn --</option>
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {!s.isActive ? ' (Ngừng hoạt động)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="edit-class-coach" className="scms-label mb-1.5">
                HLV phụ trách <span className="text-[var(--scms-danger)]">*</span>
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
                  <option value="">Chưa có HLV phụ trách bộ môn này</option>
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
              <label htmlFor="edit-class-facility" className="scms-label mb-1.5">
                Cơ sở <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="edit-class-facility"
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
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

            <div>
              <label htmlFor="edit-class-room" className="scms-label mb-1.5">
                Phòng tập
              </label>
              <input
                id="edit-class-room"
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="VD: Studio A (để trống = toàn cơ sở)"
                maxLength={100}
                className="scms-input"
              />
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
                Sĩ số tối đa (tối thiểu {Math.max(1, item.currentEnrolled)})
              </label>
              <input
                id="edit-class-capacity"
                type="number"
                min={Math.max(1, item.currentEnrolled)}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="scms-input tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="edit-class-level" className="scms-label mb-1.5">
                Trình độ
              </label>
              <input
                id="edit-class-level"
                type="text"
                list="edit-class-level-options"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                placeholder="Beginner / Intermediate / All Levels"
                maxLength={50}
                className="scms-input"
              />
              <datalist id="edit-class-level-options">
                {CLASS_LEVEL_SUGGESTIONS.map((lvl) => (
                  <option key={lvl} value={lvl} />
                ))}
              </datalist>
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
                placeholder="Gửi kèm trong thông báo tới học viên & HLV"
                className="scms-input"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--scms-border)] pt-4">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
              Đóng
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
              loading={submitting}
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
