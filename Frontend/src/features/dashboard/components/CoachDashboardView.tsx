import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CalendarDays,
  CalendarPlus,
  Clock,
  CreditCard,
  KeyRound,
  MapPin,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { useAuth } from '@/features/auth';
import {
  ClassDetailModal,
  schedulingApi,
  type ClassItem,
  type CoachSportAssignment,
} from '@/features/scheduling';
import {
  formatCenterDate,
  formatCenterTime,
  getDefaultFutureVietnamDate,
  isFutureIso,
  splitIsoToVietnamInputs,
} from '@/features/scheduling/utils/time';
import { ApiError } from '@/lib/apiClient';

function StatCard({
  label,
  value,
  sub,
  highlight,
  to,
}: {
  label: string;
  value: number | string;
  sub: string;
  highlight?: boolean;
  to?: string;
}) {
  const card = (
    <div
      className={`h-full rounded-2xl border bg-white p-5 transition-all ${
        highlight
          ? 'border-emerald-300 shadow-sm'
          : 'border-slate-200/90 shadow-xs'
      } ${to ? 'hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md' : ''}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">{label}</span>
        <span
          className={`size-2 rounded-full ${
            highlight ? 'animate-pulse bg-emerald-500' : 'bg-emerald-400'
          }`}
        />
      </div>
      <div className="text-2xl font-black tracking-tight text-slate-900 tabular-nums sm:text-3xl">
        {value}
      </div>
      <div className="mt-1 text-xs font-medium text-slate-500">{sub}</div>
    </div>
  );

  return to ? <Link to={to}>{card}</Link> : card;
}

export function CoachDashboardView() {
  const { user, coachId } = useAuth();

  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [proposals, setProposals] = useState<ClassItem[]>([]);
  const [coachSports, setCoachSports] = useState<CoachSportAssignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detailClassId, setDetailClassId] = useState<string | null>(null);

  const todayIso = useMemo(() => getDefaultFutureVietnamDate(0), []);
  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date()),
    [],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [coachClasses, myProposals, sportAssignment] = await Promise.all([
        coachId
          ? schedulingApi.getClasses({ coachId })
          : schedulingApi.getMyProposals('approved'),
        schedulingApi.getMyProposals(),
        coachId ? schedulingApi.getCoachSports(coachId).catch(() => null) : Promise.resolve(null),
      ]);
      setClasses(coachClasses);
      setProposals(myProposals);
      setCoachSports(sportAssignment);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Không thể tải dữ liệu bảng điều khiển HLV.');
    } finally {
      setLoading(false);
    }
  }, [coachId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeApprovedClasses = useMemo(
    () =>
      classes
        .filter((c) => c.status && c.approvalStatus.trim().toLowerCase() === 'approved')
        .sort((a, b) => new Date(a.scheduleTime).getTime() - new Date(b.scheduleTime).getTime()),
    [classes],
  );

  const todaySessions = useMemo(
    () =>
      activeApprovedClasses.filter(
        (c) => splitIsoToVietnamInputs(c.scheduleTime).date === todayIso,
      ),
    [activeApprovedClasses, todayIso],
  );

  const upcomingSessions = useMemo(
    () => activeApprovedClasses.filter((c) => isFutureIso(c.scheduleTime)),
    [activeApprovedClasses],
  );

  const todayEnrolledCount = useMemo(
    () => todaySessions.reduce((sum, item) => sum + item.currentEnrolled, 0),
    [todaySessions],
  );

  const totalUpcomingSeats = useMemo(
    () => upcomingSessions.reduce((sum, item) => sum + item.currentEnrolled, 0),
    [upcomingSessions],
  );

  const pendingProposals = useMemo(
    () => proposals.filter((p) => p.approvalStatus.trim().toLowerCase() === 'pending'),
    [proposals],
  );

  const nextSession = upcomingSessions[0] ?? todaySessions[0] ?? null;
  const displaySessions = (todaySessions.length > 0 ? todaySessions : upcomingSessions).slice(0, 6);
  const assignedSports = coachSports?.sports ?? [];

  return (
    <div className="space-y-6 pb-8">
      {/* Welcome Banner (matching CoachPortal CoachDashboard) */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-700/50 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -top-12 -right-12 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="pointer-events-none absolute right-48 -bottom-16 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                Huấn luyện viên · SmartGym SCMS
              </span>
              <span className="text-xs font-medium text-slate-400">{dateLabel}</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Xin chào, {user?.fullName ?? 'Huấn luyện viên'}
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-300">
              Hôm nay bạn có{' '}
              <strong className="text-emerald-400">{todaySessions.length} ca dạy</strong> (
              {todayEnrolledCount} học viên đăng ký)
              {pendingProposals.length > 0 ? (
                <>
                  {' '}
                  và <strong className="text-emerald-300">{pendingProposals.length} đề xuất mở lớp</strong>{' '}
                  đang chờ quản lý phê duyệt
                </>
              ) : (
                ''
              )}
              .
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link
              to="/scheduling"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/25 transition-colors hover:bg-emerald-400"
            >
              Lịch dạy của tôi
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/scheduling/propose"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Đề xuất mở lớp
            </Link>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              aria-label="Làm mới bảng điều khiển"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {error ? <AlertBanner variant="error" title="Không thể tải dữ liệu" message={error} /> : null}

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Ca dạy hôm nay"
          value={loading ? '--' : todaySessions.length}
          sub={`${todayEnrolledCount} lượt học viên đã đặt`}
          highlight={todaySessions.length > 0}
          to="/scheduling"
        />
        <StatCard
          label="Lớp sắp diễn ra"
          value={loading ? '--' : upcomingSessions.length}
          sub={`${totalUpcomingSeats} lượt học viên sắp tới`}
          to="/scheduling/members"
        />
        <StatCard
          label="Đề xuất chờ duyệt"
          value={loading ? '--' : pendingProposals.length}
          sub={
            pendingProposals.length > 0
              ? 'Đang chờ Center Manager duyệt'
              : 'Không có đề xuất tồn đọng'
          }
          highlight={pendingProposals.length > 0}
          to="/scheduling/proposals"
        />
        <StatCard
          label="Bộ môn phụ trách"
          value={loading ? '--' : assignedSports.length}
          sub={
            assignedSports.length > 0
              ? assignedSports.map((s) => s.name).slice(0, 2).join(', ')
              : 'Xem chuyên môn HLV'
          }
          to="/catalog/coaches"
        />
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left: Today & Upcoming Classes List */}
        <div className="space-y-4 xl:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Clock className="h-4 w-4 text-emerald-600" />
              {todaySessions.length > 0 ? 'Lịch dạy hôm nay' : 'Các buổi dạy sắp tới'}
            </h2>
            <Link
              to="/scheduling"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
            >
              Xem lịch đầy đủ
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                />
              ))}
            </div>
          ) : displaySessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <CalendarDays className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-bold text-slate-800">
                Bạn chưa có ca dạy nào trong lịch sắp tới
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Gửi đề xuất mở lớp mới để quản lý trung tâm phê duyệt và xếp lịch.
              </p>
              <Link
                to="/scheduling/propose"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Đề xuất mở lớp mới
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {displaySessions.map((session) => {
                const isToday = splitIsoToVietnamInputs(session.scheduleTime).date === todayIso;
                return (
                  <div
                    key={session.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition-all hover:border-emerald-300 sm:flex-row sm:items-center sm:p-5"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-slate-900">
                          {session.className}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            isToday
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-slate-50 text-slate-700'
                          }`}
                        >
                          {isToday ? 'Hôm nay' : formatCenterDate(session.scheduleTime)}
                        </span>
                        {session.sportName ? (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            {session.sportName}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500">
                        <span className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-emerald-600" />
                          {formatCenterTime(session.scheduleTime)} – {formatCenterTime(session.endsAt)}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {session.facilityName ?? 'Cơ sở'}
                          {session.room ? ` · ${session.room}` : ''}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-slate-400" />
                          <strong className="text-slate-800">
                            {session.currentEnrolled}/{session.capacity}
                          </strong>{' '}
                          học viên
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailClassId(session.id)}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700"
                      >
                        Chi tiết & Sĩ số
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Sidebar: Next Session + Pending Proposals + Quick Shortcuts */}
        <div className="space-y-5">
          {nextSession ? (
            <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-5 text-white shadow-sm">
              <div>
                <span className="text-[11px] font-bold tracking-wider text-emerald-400 uppercase">
                  Lớp sắp bắt đầu
                </span>
                <h3 className="mt-1 text-lg font-bold text-white">{nextSession.className}</h3>
                <div className="mt-2 space-y-1 text-xs font-medium text-slate-300">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-emerald-400" />
                    {formatCenterDate(nextSession.scheduleTime)} ·{' '}
                    {formatCenterTime(nextSession.scheduleTime)}–{formatCenterTime(nextSession.endsAt)}
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {nextSession.facilityName ?? 'Cơ sở'}
                    {nextSession.room ? ` (${nextSession.room})` : ''}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
                <span className="text-xs text-slate-400">
                  {nextSession.currentEnrolled}/{nextSession.capacity} học viên
                </span>
                <button
                  type="button"
                  onClick={() => setDetailClassId(nextSession.id)}
                  className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900 transition-colors hover:bg-slate-100"
                >
                  Xem sĩ số →
                </button>
              </div>
            </div>
          ) : null}

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Đề xuất cần theo dõi</h3>
              <span className="text-xs font-semibold text-slate-500">
                {pendingProposals.length} chờ duyệt
              </span>
            </div>

            {pendingProposals.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-4 text-center text-xs font-medium text-slate-500">
                Không có đề xuất mở lớp nào đang chờ duyệt.
              </div>
            ) : (
              <div className="space-y-2">
                {pendingProposals.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setDetailClassId(p.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left text-xs transition-colors hover:bg-slate-100"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate font-semibold text-slate-900">{p.className}</p>
                      <p className="text-[11px] text-slate-500">
                        {formatCenterDate(p.scheduleTime)} · {formatCenterTime(p.scheduleTime)}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-emerald-700">Chi tiết →</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="mb-1 text-sm font-bold text-slate-900">Truy cập nhanh</h3>
            {[
              { label: 'Lịch giảng dạy theo tuần', to: '/scheduling', icon: CalendarDays },
              { label: 'Danh sách học viên phụ trách', to: '/scheduling/members', icon: Users },
              { label: 'Chuyên môn & Bộ môn', to: '/catalog/coaches', icon: Award },
              { label: 'Hồ sơ Huấn luyện viên', to: '/memberships', icon: CreditCard },
              { label: 'Đổi mật khẩu tài khoản', to: '/change-password', icon: KeyRound },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-800"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-emerald-600" />
                    {item.label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <ClassDetailModal classId={detailClassId} onClose={() => setDetailClassId(null)} />
    </div>
  );
}
