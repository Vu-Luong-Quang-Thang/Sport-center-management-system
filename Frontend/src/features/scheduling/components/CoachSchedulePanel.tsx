import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, Eye, List, Loader2, MapPin, RefreshCw, Search, Users } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type { ClassItem } from '../types/scheduling';
import { formatCenterDate, formatCenterTime, splitIsoToVietnamInputs } from '../utils/time';
import { ApprovalStatusBadge, ClassLifecycleBadge } from './StatusBadges';
import { WeeklyCalendarGrid } from './WeeklyCalendarGrid';

interface CoachSchedulePanelProps {
  coachId: string | null;
  refreshSignal: number;
  onSelectDetail: (classId: string) => void;
}

export function CoachSchedulePanel({
  coachId,
  refreshSignal,
  onSelectDetail,
}: CoachSchedulePanelProps) {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'week' | 'list'>('week');
  const [weekOffset, setWeekOffset] = useState(0);
  const [search, setSearch] = useState('');
  const [sportFilter, setSportFilter] = useState('all');
  const [approvalFilter, setApprovalFilter] = useState('all');

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = coachId
        ? await schedulingApi.getClasses({ coachId })
        : await schedulingApi.getMyProposals();
      setClasses(data);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Không thể tải lịch giảng dạy của bạn.');
    } finally {
      setLoading(false);
    }
  }, [coachId]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule, refreshSignal]);

  const sportOptions = useMemo(() => {
    const names = new Set<string>();
    classes.forEach((c) => {
      if (c.sportName) names.add(c.sportName);
    });
    return ['all', ...Array.from(names)];
  }, [classes]);

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classes.filter((c) => {
      if (sportFilter !== 'all' && c.sportName !== sportFilter) return false;
      if (approvalFilter !== 'all' && c.approvalStatus.trim().toLowerCase() !== approvalFilter) {
        return false;
      }
      if (q) {
        const matched = [c.className, c.sportName, c.facilityName, c.room]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q));
        if (!matched) return false;
      }
      return true;
    });
  }, [approvalFilter, classes, search, sportFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, ClassItem[]>();
    const sorted = [...filteredClasses].sort(
      (a, b) => new Date(a.scheduleTime).getTime() - new Date(b.scheduleTime).getTime(),
    );
    for (const item of sorted) {
      const dateIso = splitIsoToVietnamInputs(item.scheduleTime).date;
      const arr = map.get(dateIso) ?? [];
      arr.push(item);
      map.set(dateIso, arr);
    }
    return Array.from(map.entries());
  }, [filteredClasses]);

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên lớp, phòng, cơ sở..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              aria-label="Lọc bộ môn"
              value={sportFilter}
              onChange={(e) => setSportFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              {sportOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'all' ? 'Tất cả bộ môn' : opt}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc trạng thái duyệt"
              value={approvalFilter}
              onChange={(e) => setApprovalFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="approved">Đã duyệt</option>
              <option value="pending">Chờ duyệt</option>
              <option value="rejected">Từ chối</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  viewMode === 'week'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Lịch tuần
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  viewMode === 'list'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Danh sách
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadSchedule()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Tải lại
            </button>
          </div>
        </div>
      </div>

      {error ? <AlertBanner variant="error" message={error} /> : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Đang tải lịch giảng dạy...
        </div>
      ) : viewMode === 'week' ? (
        <WeeklyCalendarGrid
          classes={filteredClasses}
          weekOffset={weekOffset}
          onWeekOffsetChange={setWeekOffset}
          onSelectDetail={onSelectDetail}
          showCoachName={false}
          emptyActionLabel="Chuyển sang dạng danh sách"
          onEmptyAction={() => setViewMode('list')}
        />
      ) : groupedByDate.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          Không có ca dạy nào khớp với bộ lọc hiện tại.
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByDate.map(([dateIso, items]) => (
            <section key={dateIso} className="space-y-2.5">
              <h3 className="text-xs font-extrabold tracking-wider text-emerald-700 uppercase">
                {formatCenterDate(items[0].scheduleTime)} ({items.length} buổi)
              </h3>
              <div className="space-y-2.5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-emerald-300 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{item.className}</span>
                        <ApprovalStatusBadge status={item.approvalStatus} />
                        <ClassLifecycleBadge
                          status={item.status}
                          approvalStatus={item.approvalStatus}
                          scheduleTime={item.scheduleTime}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        <span className="flex items-center gap-1.5 font-medium text-slate-700">
                          <Clock className="h-3.5 w-3.5 text-emerald-600" />
                          {formatCenterTime(item.scheduleTime)}–{formatCenterTime(item.endsAt)} (
                          {item.durationMinutes} phút)
                        </span>
                        <span className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {item.facilityName ?? '—'} {item.room ? `· ${item.room}` : ''}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-slate-400" />
                          {item.currentEnrolled}/{item.capacity} học viên
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectDetail(item.id)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Chi tiết & Học viên
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
