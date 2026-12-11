import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Dumbbell,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type { ClassDetail, ClassItem } from '../types/scheduling';
import { formatCenterDate, formatCenterTime } from '../utils/time';
import { BookingStatusBadge } from './StatusBadges';

interface CoachMembersPanelProps {
  coachId: string | null;
  refreshSignal: number;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function CoachMembersPanel({ coachId, refreshSignal }: CoachMembersPanelProps) {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [searchClass, setSearchClass] = useState('');
  const [sportFilter, setSportFilter] = useState('all');

  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [classDetail, setClassDetail] = useState<ClassDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [searchMember, setSearchMember] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const loadClasses = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const data = coachId
        ? await schedulingApi.getClasses({ coachId })
        : await schedulingApi.getMyProposals();
      setClasses(data.filter((c) => c.approvalStatus.trim().toLowerCase() === 'approved'));
    } catch (err: unknown) {
      setListError(err instanceof ApiError ? err.message : 'Không thể tải danh sách lớp phụ trách.');
    } finally {
      setLoadingList(false);
    }
  }, [coachId]);

  useEffect(() => {
    void loadClasses();
  }, [loadClasses, refreshSignal]);

  const loadClassDetail = useCallback(async (id: string) => {
    setLoadingDetail(true);
    setDetailError(null);
    try {
      setClassDetail(await schedulingApi.getClassDetail(id));
    } catch (err: unknown) {
      setDetailError(err instanceof ApiError ? err.message : 'Không thể tải danh sách học viên lớp này.');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (selectedClassId) {
      void loadClassDetail(selectedClassId);
    } else {
      setClassDetail(null);
    }
  }, [loadClassDetail, selectedClassId]);

  const sportOptions = useMemo(() => {
    const set = new Set<string>();
    classes.forEach((c) => {
      if (c.sportName) set.add(c.sportName);
    });
    return ['all', ...Array.from(set)];
  }, [classes]);

  const filteredClasses = useMemo(() => {
    const q = searchClass.trim().toLowerCase();
    return classes
      .filter((c) => {
        if (sportFilter !== 'all' && c.sportName !== sportFilter) return false;
        if (q) {
          return [c.className, c.sportName, c.facilityName, c.room]
            .filter(Boolean)
            .some((v) => v!.toLowerCase().includes(q));
        }
        return true;
      })
      .sort((a, b) => new Date(b.scheduleTime).getTime() - new Date(a.scheduleTime).getTime());
  }, [classes, searchClass, sportFilter]);

  const totalEnrolled = useMemo(
    () => classes.reduce((sum, c) => sum + c.currentEnrolled, 0),
    [classes],
  );
  const activeOpenCount = useMemo(() => classes.filter((c) => c.status).length, [classes]);

  const filteredMembers = useMemo(() => {
    const members = classDetail?.enrolledMembers ?? [];
    const q = searchMember.trim().toLowerCase();
    return members.filter((m) => {
      if (statusFilter !== 'all' && m.bookingStatus.trim().toLowerCase() !== statusFilter) {
        return false;
      }
      if (q) {
        return (
          m.fullName.toLowerCase().includes(q) ||
          (m.memberCode ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [classDetail, searchMember, statusFilter]);

  if (selectedClassId) {
    return (
      <div className="space-y-5">
        <div>
          <button
            type="button"
            onClick={() => {
              setSelectedClassId(null);
              setSearchMember('');
              setStatusFilter('all');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4 text-slate-500" />
            Quay lại danh sách lớp phụ trách
          </button>
        </div>

        {detailError ? <AlertBanner variant="error" message={detailError} /> : null}

        {loadingDetail ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
            Đang tải danh sách học viên của lớp...
          </div>
        ) : classDetail ? (
          <>
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:flex-row md:items-center">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  {classDetail.sportName ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                      <Dumbbell className="h-3.5 w-3.5" />
                      {classDetail.sportName}
                    </span>
                  ) : null}
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {classDetail.level ?? 'All Levels'}
                  </span>
                </div>
                <h2 className="text-xl font-extrabold text-slate-900">{classDetail.className}</h2>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Clock className="h-3.5 w-3.5 text-emerald-600" />
                    {formatCenterDate(classDetail.scheduleTime)} ·{' '}
                    {formatCenterTime(classDetail.scheduleTime)}–{formatCenterTime(classDetail.endsAt)}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {classDetail.facilityName ?? '—'} {classDetail.room ? `· ${classDetail.room}` : ''}
                  </span>
                  <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <Users className="h-3.5 w-3.5 text-slate-400" />
                    Sĩ số: {classDetail.currentEnrolled}/{classDetail.capacity} học viên
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void loadClassDetail(classDetail.id)}
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 md:self-center"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Làm mới sĩ số
              </button>
            </div>

            {/* Member Search & Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchMember}
                  onChange={(e) => setSearchMember(e.target.value)}
                  placeholder="Tìm tên học viên hoặc mã hội viên..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <select
                aria-label="Lọc trạng thái đặt chỗ"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
              >
                <option value="all">Tất cả trạng thái ({classDetail.enrolledMembers.length})</option>
                <option value="confirmed">Đã xác nhận</option>
                <option value="waiting">Danh sách chờ</option>
                <option value="pending">Đang chờ</option>
              </select>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <Users className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 text-sm font-bold text-slate-800">Không có học viên phù hợp</p>
                <p className="mt-1 text-xs text-slate-500">
                  Lớp chưa có học viên đăng ký hoặc không khớp từ khóa tìm kiếm.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredMembers.map((member) => (
                  <div
                    key={member.userId}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-emerald-300"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-emerald-300">
                        {getInitials(member.fullName)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{member.fullName}</p>
                        <p className="font-mono text-xs text-slate-500">
                          {member.memberCode ?? member.userId.slice(0, 8)}
                        </p>
                      </div>
                    </div>
                    <BookingStatusBadge status={member.bookingStatus} />
                  </div>
                ))}
              </div>
            )}
          </>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Lớp đã duyệt</p>
          <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">{classes.length}</p>
          <p className="mt-1 text-xs text-slate-500">Thuộc phân công của bạn</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Đang mở lớp</p>
          <p className="mt-2 text-2xl font-black text-emerald-700 tabular-nums">{activeOpenCount}</p>
          <p className="mt-1 text-xs text-slate-500">Không bao gồm lớp đã hủy</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Tổng lượt đăng ký</p>
          <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">{totalEnrolled}</p>
          <p className="mt-1 text-xs text-slate-500">Nhấn vào lớp để xem danh sách học viên</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchClass}
            onChange={(e) => setSearchClass(e.target.value)}
            placeholder="Tìm lớp học, phòng, cơ sở..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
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

          <button
            type="button"
            onClick={() => void loadClasses()}
            disabled={loadingList}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            Tải lại
          </button>
        </div>
      </div>

      {listError ? <AlertBanner variant="error" message={listError} /> : null}

      {loadingList ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Đang tải danh sách lớp phụ trách...
        </div>
      ) : filteredClasses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-slate-800">Chưa có lớp học nào phù hợp</p>
          <p className="mt-1 text-xs text-slate-500">
            Các lớp đã được Manager phê duyệt sẽ hiển thị tại đây để bạn theo dõi sĩ số học viên.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredClasses.map((cls) => {
            const fillPct = cls.capacity > 0 ? Math.min(100, Math.round((cls.currentEnrolled / cls.capacity) * 100)) : 0;
            return (
              <div
                key={cls.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-emerald-300 hover:shadow-md"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                      {cls.sportName ?? 'Bộ môn'}
                    </span>
                    <span
                      className={`text-[11px] font-bold ${
                        cls.status ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    >
                      {cls.status ? '● Đang mở' : 'Đã hủy'}
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-slate-900">{cls.className}</h3>

                  <div className="space-y-1 text-xs text-slate-500">
                    <p className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-emerald-600" />
                      {formatCenterDate(cls.scheduleTime)} · {formatCenterTime(cls.scheduleTime)}–
                      {formatCenterTime(cls.endsAt)}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {cls.facilityName ?? '—'} {cls.room ? `· ${cls.room}` : ''}
                    </p>
                  </div>

                  <div className="pt-1">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Sĩ số đăng ký</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {cls.currentEnrolled}/{cls.capacity} ({fillPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedClassId(cls.id)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-600"
                >
                  Xem danh sách học viên
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
