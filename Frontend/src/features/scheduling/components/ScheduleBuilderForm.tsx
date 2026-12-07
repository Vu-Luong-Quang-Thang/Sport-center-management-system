import { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, CheckCircle2, Eye, Loader2, Send, Sparkles, XCircle } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import {
  CLASS_LEVEL_SUGGESTIONS,
  DAY_OF_WEEK_OPTIONS,
  type ClassItem,
  type FacilityOption,
  type SchedulePreviewResult,
  type ScheduleType,
  type SportCoachOption,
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

  const [sportId, setSportId] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [coachId, setCoachId] = useState('');
  const [className, setClassName] = useState('');
  const [scheduleType, setScheduleType] = useState<ScheduleType>('ONE_TIME');
  const [startDate, setStartDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [capacity, setCapacity] = useState(15);
  const [level, setLevel] = useState('All Levels');
  const [room, setRoom] = useState('');
  const [weeks, setWeeks] = useState(4);
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([defaultWeekday]);

  const [sportCoaches, setSportCoaches] = useState<SportCoachOption[]>([]);
  const [loadingCoaches, setLoadingCoaches] = useState(false);
  const [qualifiedCoachSportIds, setQualifiedCoachSportIds] = useState<Set<string> | null>(null);

  const [previewResult, setPreviewResult] = useState<SchedulePreviewResult | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!sportId && activeSports.length > 0) {
      setSportId(activeSports[0].id);
    }
  }, [activeSports, sportId]);

  useEffect(() => {
    if (!facilityId && activeFacilities.length > 0) {
      setFacilityId(activeFacilities[0].id);
    }
  }, [activeFacilities, facilityId]);

  useEffect(() => {
    if (mode !== 'manager' || !sportId) {
      setSportCoaches([]);
      return;
    }

    let active = true;
    setLoadingCoaches(true);

    schedulingApi
      .getSportCoaches(sportId, false)
      .then((list) => {
        if (!active) return;
        const activeList = list.filter((c) => c.isActive);
        setSportCoaches(activeList);
        setCoachId((prev) =>
          prev && activeList.some((c) => c.coachId === prev) ? prev : activeList[0]?.coachId ?? '',
        );
      })
      .catch(() => {
        if (active) {
          setSportCoaches([]);
          setCoachId('');
        }
      })
      .finally(() => {
        if (active) setLoadingCoaches(false);
      });

    return () => {
      active = false;
    };
  }, [mode, sportId]);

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
    endMode: scheduleType === 'RECURRING' ? ('BY_WEEKS' as const) : undefined,
    weeks: scheduleType === 'RECURRING' ? Number(weeks) : undefined,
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

    if (!sportId || !facilityId) {
      setFormError('Vui lòng chọn Bộ môn và Cơ sở tập luyện.');
      return;
    }
    if (mode === 'manager' && !coachId) {
      setFormError('Vui lòng chọn Huấn luyện viên có chuyên môn phụ trách.');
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
        level: level.trim() || null,
        room: room.trim() || null,
        daysOfWeek: scheduleType === 'RECURRING' ? daysOfWeek : undefined,
        endMode: scheduleType === 'RECURRING' ? ('BY_WEEKS' as const) : undefined,
        weeks: scheduleType === 'RECURRING' ? Number(weeks) : undefined,
      };

      const created =
        mode === 'manager'
          ? await schedulingApi.createClasses({ ...basePayload, coachId })
          : await schedulingApi.proposeClasses(basePayload);

      // Refresh preview so user sees exact generated schedule if needed
      setSuccessMessage(
        mode === 'manager'
          ? `Đã tạo thành công ${created.length} buổi lớp "${created[0]?.className ?? className}" ở trạng thái Đã duyệt.`
          : `Đã gửi đề xuất ${created.length} buổi lớp "${created[0]?.className ?? className}" chờ Quản lý phê duyệt.`,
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
  const startDayNotSelected =
    scheduleType === 'RECURRING' && startDateWeekday !== null && !daysOfWeek.includes(startDateWeekday);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {mode === 'manager' ? 'Tạo lớp học đơn hoặc định kỳ' : 'Đề xuất mở lớp học mới'}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {mode === 'manager'
                ? 'Lớp do Quản lý tạo được duyệt trực tiếp (approved) và kiểm tra xung đột HLV/phòng theo transaction.'
                : 'Đề xuất của HLV tạo ở trạng thái chờ duyệt (pending), yêu cầu buổi 1 cách hiện tại tối thiểu 24 giờ.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            Giờ trung tâm UTC+7 (06:00–22:00)
          </span>
        </div>

        {formError ? <AlertBanner variant="error" title="Không thể lưu lịch lớp" message={formError} /> : null}
        {successMessage ? <AlertBanner variant="success" title="Thành công" message={successMessage} /> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tên lớp học <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="VD: Morning Yoga Flow / Boxing Cơ Bản"
              maxLength={200}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Bộ môn <span className="text-rose-600">*</span>
            </label>
            <select
              value={sportId}
              onChange={(e) => {
                setSportId(e.target.value);
                setPreviewResult(null);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
            >
              <option value="">-- Chọn bộ môn --</option>
              {activeSports.map((sport) => {
                const isQualified = qualifiedCoachSportIds?.has(sport.id);
                return (
                  <option key={sport.id} value={sport.id}>
                    {sport.name}
                    {mode === 'coach' && qualifiedCoachSportIds
                      ? isQualified
                        ? ' (Chuyên môn của bạn)'
                        : ' (Chưa gán chuyên môn)'
                      : ''}
                  </option>
                );
              })}
            </select>
            {mode === 'coach' && qualifiedCoachSportIds && sportId && !qualifiedCoachSportIds.has(sportId) ? (
              <p className="mt-1 text-[11px] font-medium text-amber-700">
                Lưu ý: Tài khoản HLV của bạn chưa được gán chuyên môn bộ môn này; Backend sẽ từ chối nếu chưa phân công.
              </p>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Cơ sở tập luyện <span className="text-rose-600">*</span>
            </label>
            <select
              value={facilityId}
              onChange={(e) => setFacilityId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
            >
              <option value="">-- Chọn cơ sở --</option>
              {activeFacilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {mode === 'manager' ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Huấn luyện viên phụ trách <span className="text-rose-600">*</span>
              </label>
              <select
                value={coachId}
                onChange={(e) => setCoachId(e.target.value)}
                disabled={loadingCoaches || sportCoaches.length === 0}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-100"
              >
                {loadingCoaches ? (
                  <option value="">Đang tải HLV đủ chuyên môn...</option>
                ) : sportCoaches.length === 0 ? (
                  <option value="">Bộ môn chưa có HLV phụ trách</option>
                ) : (
                  sportCoaches.map((c) => (
                    <option key={c.coachId} value={c.coachId}>
                      {c.fullName}
                      {c.specialty ? ` · ${c.specialty}` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Phòng tập</label>
            <input
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="VD: Studio A (để trống = khóa cả cơ sở)"
              maxLength={100}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Trình độ</label>
            <input
              type="text"
              list="create-class-level-options"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              placeholder="All Levels / Beginner / Intermediate"
              maxLength={50}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
            <datalist id="create-class-level-options">
              {CLASS_LEVEL_SUGGESTIONS.map((lvl) => (
                <option key={lvl} value={lvl} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Sĩ số tối đa <span className="text-rose-600">*</span>
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 uppercase">Cấu hình lịch học</span>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              {(['ONE_TIME', 'RECURRING'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setScheduleType(type);
                    setPreviewResult(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    scheduleType === type
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {type === 'ONE_TIME' ? 'Một buổi (ONE_TIME)' : 'Định kỳ hàng tuần (RECURRING)'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Ngày bắt đầu (Buổi 1)
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Giờ bắt đầu (UTC+7)
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setPreviewResult(null);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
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
                onChange={(e) => {
                  setDurationMinutes(Number(e.target.value));
                  setPreviewResult(null);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {scheduleType === 'RECURRING' ? (
            <div className="space-y-3 border-t border-slate-200 pt-3">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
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
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                            selected
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                          title={day.fullLabel}
                        >
                          {day.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  {startDayNotSelected ? (
                    <p className="mt-1.5 text-[11px] font-medium text-rose-600">
                      Ngày bắt đầu đang chọn chưa nằm trong các thứ lặp lại.
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Số tuần lặp (1–24)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={weeks}
                    onChange={(e) => {
                      setWeeks(Number(e.target.value));
                      setPreviewResult(null);
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={handlePreview}
            disabled={previewing || submitting}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60"
          >
            {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
            Xem trước lịch (Preview API)
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === 'manager' ? (
              <CalendarPlus className="h-4 w-4" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {mode === 'manager' ? 'Tạo lớp ngay (Approved)' : 'Gửi đề xuất mở lớp'}
          </button>
        </div>
      </form>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
        <div className="border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-slate-900">Kết quả xem trước lịch</h3>
          <p className="mt-1 text-xs text-slate-500">
            Sinh trực tiếp từ <code className="font-mono text-slate-700">POST /api/classes/schedule-preview</code> (không lưu DB).
          </p>
        </div>

        {!previewResult ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-12 text-center">
            <Eye className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-700">Chưa chạy xem trước lịch</p>
            <p className="mt-1 text-xs text-slate-500">
              Chọn ngày/giờ và bấm <strong>Xem trước lịch</strong> để kiểm tra quy tắc khung giờ 06:00–22:00 và toàn bộ danh sách buổi sinh ra.
            </p>
          </div>
        ) : !previewResult.isValid ? (
          <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-rose-800">
              <XCircle className="h-4 w-4 shrink-0" />
              Lịch không hợp lệ
            </div>
            <ul className="list-disc space-y-1 pl-5 text-xs text-rose-700">
              {previewResult.errors.map((errMsg) => (
                <li key={errMsg}>{errMsg}</li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div>
                <p className="text-[11px] font-medium text-emerald-700">Tổng số buổi</p>
                <p className="flex items-center gap-1.5 text-lg font-extrabold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {previewResult.totalSessions} buổi
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-emerald-700">Ngày kết thúc dự kiến</p>
                <p className="text-sm font-bold text-emerald-900">
                  {formatDateOnlyDisplay(previewResult.calculatedEndDate)}
                </p>
              </div>
            </div>

            <div className="max-h-96 overflow-y-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Buổi</th>
                    <th className="px-3 py-2">Ngày (UTC+7)</th>
                    <th className="px-3 py-2">Khung giờ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {previewResult.sessions.map((session) => (
                    <tr key={session.sessionNumber}>
                      <td className="px-3 py-2 font-mono font-semibold text-slate-700">
                        #{session.sessionNumber}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {formatCenterDate(session.startAt)}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-700">
                        {formatCenterTime(session.startAt)} – {formatCenterTime(session.endAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
