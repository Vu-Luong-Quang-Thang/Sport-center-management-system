import { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, CheckCircle2, Eye, Send, Sparkles, XCircle } from 'lucide-react';
import { AlertBanner, Button, SectionCard } from '@/components/ui';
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
      <SectionCard
        className="lg:col-span-7"
        title={mode === 'manager' ? 'Tạo lớp học đơn hoặc định kỳ' : 'Đề xuất mở lớp học mới'}
        subtitle={
          mode === 'manager'
            ? 'Lớp do Quản lý tạo được kích hoạt ngay và tự động kiểm tra trùng lịch HLV/phòng.'
            : 'Đề xuất mở lớp sẽ gửi lên Quản lý phê duyệt và cần hẹn buổi đầu tiên cách hiện tại tối thiểu 24 giờ.'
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
              <label htmlFor="builder-sport" className="scms-label mb-1.5">
                Bộ môn <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="builder-sport"
                value={sportId}
                onChange={(e) => {
                  setSportId(e.target.value);
                  setPreviewResult(null);
                }}
                className="scms-select"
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
                <p className="mt-1.5 text-[11px] font-medium text-[var(--scms-warn-text)]">
                  Lưu ý: Tài khoản HLV của bạn chưa được gán chuyên môn bộ môn này. Hệ thống sẽ từ chối nếu huấn luyện viên chưa được phân công bộ môn này.
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="builder-facility" className="scms-label mb-1.5">
                Cơ sở tập luyện <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="builder-facility"
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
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

            {mode === 'manager' ? (
              <div>
                <label htmlFor="builder-coach" className="scms-label mb-1.5">
                  Huấn luyện viên phụ trách <span className="text-[var(--scms-danger)]">*</span>
                </label>
                <select
                  id="builder-coach"
                  value={coachId}
                  onChange={(e) => setCoachId(e.target.value)}
                  disabled={loadingCoaches || sportCoaches.length === 0}
                  className="scms-select"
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
              <label htmlFor="builder-room" className="scms-label mb-1.5">
                Phòng tập
              </label>
              <input
                id="builder-room"
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="VD: Studio A (để trống = khóa cả cơ sở)"
                maxLength={100}
                className="scms-input"
              />
            </div>

            <div>
              <label htmlFor="builder-level" className="scms-label mb-1.5">
                Trình độ
              </label>
              <input
                id="builder-level"
                type="text"
                list="create-class-level-options"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                placeholder="All Levels / Beginner / Intermediate"
                maxLength={50}
                className="scms-input"
              />
              <datalist id="create-class-level-options">
                {CLASS_LEVEL_SUGGESTIONS.map((lvl) => (
                  <option key={lvl} value={lvl} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="builder-capacity" className="scms-label mb-1.5">
                Sĩ số tối đa <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="builder-capacity"
                type="number"
                min={1}
                max={500}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="scms-input tabular-nums"
              />
            </div>
          </div>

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
                    {type === 'ONE_TIME' ? 'Một buổi' : 'Định kỳ hàng tuần'}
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

            {scheduleType === 'RECURRING' ? (
              <div className="space-y-3 border-t border-[var(--scms-border)] pt-3">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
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
                    {startDayNotSelected ? (
                      <p className="mt-1.5 text-[11px] font-medium text-[var(--scms-danger-text)]">
                        Ngày bắt đầu đang chọn chưa nằm trong các thứ lặp lại.
                      </p>
                    ) : null}
                  </div>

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
              leftIcon={mode === 'manager' ? <CalendarPlus className="h-4 w-4" /> : <Send className="h-4 w-4" />}
            >
              {mode === 'manager' ? 'Tạo lớp ngay' : 'Gửi đề xuất mở lớp'}
            </Button>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        className="lg:col-span-5"
        title="Kết quả xem trước lịch"
        subtitle="Hệ thống kiểm tra quy tắc khung giờ 06:00–22:00 và liệt kê toàn bộ danh sách buổi dự kiến trước khi lưu."
      >
        {!previewResult ? (
          <div className="rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] px-5 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text-muted)]">
              <Eye className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-bold text-[var(--scms-text)]">Chưa chạy xem trước lịch</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--scms-text-muted)]">
              Chọn ngày/giờ và bấm{' '}
              <strong className="text-[var(--scms-accent-text)]">Xem trước lịch học</strong> để kiểm tra quy tắc khung giờ 06:00–22:00 và toàn bộ danh sách buổi sinh ra.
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
