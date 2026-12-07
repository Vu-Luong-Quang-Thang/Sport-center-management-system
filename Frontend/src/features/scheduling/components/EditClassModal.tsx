import { useEffect, useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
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

  if (!item) {
    return null;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-class-title"
    >
      <form
        onSubmit={handleSubmit}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
              Cập nhật & Dời lịch lớp
            </p>
            <h2 id="edit-class-title" className="text-lg font-bold text-slate-900">
              {item.className}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Đóng chỉnh sửa"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {error ? <AlertBanner variant="error" title="Không thể cập nhật lớp" message={error} /> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tên lớp học <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                maxLength={200}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Bộ môn <span className="text-rose-600">*</span>
              </label>
              <select
                value={sportId}
                onChange={(e) => setSportId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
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
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                HLV phụ trách <span className="text-rose-600">*</span>
              </label>
              <select
                value={coachId}
                onChange={(e) => setCoachId(e.target.value)}
                disabled={loadingCoaches || coaches.length === 0}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-100"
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
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Cơ sở <span className="text-rose-600">*</span>
              </label>
              <select
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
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
              <label className="mb-1 block text-xs font-semibold text-slate-700">Phòng tập</label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="VD: Studio A (để trống = toàn cơ sở)"
                maxLength={100}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Ngày học mới (UTC+7) <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Giờ bắt đầu (06:00–22:00) <span className="text-rose-600">*</span>
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Thời lượng (30–180 phút)
              </label>
              <input
                type="number"
                min={30}
                max={180}
                step={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Sĩ số tối đa (tối thiểu {Math.max(1, item.currentEnrolled)})
              </label>
              <input
                type="number"
                min={Math.max(1, item.currentEnrolled)}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Trình độ</label>
              <input
                type="text"
                list="edit-class-level-options"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                placeholder="Beginner / Intermediate / All Levels"
                maxLength={50}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
              <datalist id="edit-class-level-options">
                {CLASS_LEVEL_SUGGESTIONS.map((lvl) => (
                  <option key={lvl} value={lvl} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lý do dời lịch / cập nhật
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Gửi kèm trong thông báo tới học viên & HLV"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Lưu thay đổi
          </button>
        </div>
      </form>
    </div>
  );
}
