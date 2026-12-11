import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  Dumbbell,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { EmptyState } from '@/components/ui/EmptyState';
import { KpiCardsSkeleton, TableSkeleton } from '@/components/ui/LoadingSkeleton';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/features/auth';
import { formatDate, formatNumber, formatTimeRange } from '@/lib/formatters';
import { ROLE_LABELS, USER_ROLES, type UserRole } from '@/lib/roles';
import {
  fetchRoleDashboardSnapshot,
  type DashboardClassItem,
  type RoleDashboardSnapshot,
} from '../api/dashboardApi';
import { DashboardKpiCard, type DashboardKpiCardProps } from '../components/DashboardKpiCard';

interface RoleDashboardPageProps {
  expectedRole: UserRole;
}

interface RoleShortcut {
  label: string;
  desc: string;
  to: string;
  icon: typeof Users;
}

const ROLE_CONFIG: Record<
  UserRole,
  {
    eyebrow: string;
    subtitle: string;
    primaryCta: { label: string; to: string };
    shortcuts: RoleShortcut[];
  }
> = {
  [USER_ROLES.CENTER_MANAGER]: {
    eyebrow: 'Điều hành trung tâm',
    subtitle: 'Theo dõi hội viên, tỷ lệ lấp đầy lớp học, đề xuất từ huấn luyện viên và danh mục cơ sở.',
    primaryCta: { label: 'Duyệt & xếp lịch lớp', to: '/scheduling' },
    shortcuts: [
      {
        label: 'Quản lý tài khoản',
        desc: 'Tạo nhân sự, phân quyền vai trò và kiểm soát trạng thái tài khoản.',
        to: '/users',
        icon: Users,
      },
      {
        label: 'Bộ môn & Cơ sở',
        desc: 'Cấu hình bộ môn, địa điểm tập luyện, chuyên môn HLV và bảng giá.',
        to: '/catalog',
        icon: Building2,
      },
      {
        label: 'Lịch lớp & Phê duyệt',
        desc: 'Tạo lớp định kỳ và phê duyệt đề xuất mở lớp của huấn luyện viên.',
        to: '/scheduling',
        icon: CalendarDays,
      },
      {
        label: 'Gói tập & Hội viên',
        desc: 'Quản lý gói thành viên và vòng đời đăng ký gói tập.',
        to: '/memberships',
        icon: CreditCard,
      },
    ],
  },
  [USER_ROLES.RECEPTIONIST]: {
    eyebrow: 'Vận hành quầy lễ tân',
    subtitle: 'Tiếp đón khách hàng, kích hoạt gói tập tại quầy và theo dõi sĩ số các lớp học sắp diễn ra.',
    primaryCta: { label: 'Đăng ký khách tại quầy', to: '/front-desk' },
    shortcuts: [
      {
        label: 'Đăng ký tại quầy',
        desc: 'Tạo tài khoản và kích hoạt gói hội viên nhanh cho khách đến trực tiếp.',
        to: '/front-desk',
        icon: UserCheck,
      },
      {
        label: 'Hồ sơ & Gói tập',
        desc: 'Tra cứu thông tin gói hội viên, hỗ trợ gia hạn hoặc tạm dừng gói.',
        to: '/memberships',
        icon: CreditCard,
      },
      {
        label: 'Đặt lớp & Lịch học',
        desc: 'Xem tình trạng chỗ trống và hỗ trợ đặt lớp cho hội viên.',
        to: '/bookings',
        icon: ShieldCheck,
      },
      {
        label: 'Đổi mật khẩu',
        desc: 'Cập nhật mật khẩu bảo mật cho tài khoản nhân sự.',
        to: '/change-password',
        icon: KeyRound,
      },
    ],
  },
  [USER_ROLES.COACH]: {
    eyebrow: 'Không gian huấn luyện viên',
    subtitle: 'Theo dõi lịch giảng dạy sắp tới, quản lý đề xuất mở lớp và sĩ số học viên đăng ký.',
    primaryCta: { label: 'Đề xuất & quản lý lịch', to: '/scheduling' },
    shortcuts: [
      {
        label: 'Lịch lớp & Đề xuất',
        desc: 'Gửi đề xuất mở lớp mới và theo dõi trạng thái phê duyệt.',
        to: '/scheduling',
        icon: CalendarDays,
      },
      {
        label: 'Lịch dạy & Học viên',
        desc: 'Xem lịch giảng dạy theo tuần và danh sách học viên đã xác nhận.',
        to: '/bookings',
        icon: ShieldCheck,
      },
      {
        label: 'Bộ môn & Cơ sở',
        desc: 'Tra cứu thông tin các bộ môn chuyên môn và địa điểm giảng dạy.',
        to: '/catalog',
        icon: Building2,
      },
      {
        label: 'Đổi mật khẩu',
        desc: 'Cập nhật mật khẩu tài khoản huấn luyện viên.',
        to: '/change-password',
        icon: KeyRound,
      },
    ],
  },
  [USER_ROLES.MEMBER]: {
    eyebrow: 'Không gian hội viên',
    subtitle: 'Theo dõi gói tập đang hiệu lực, lịch lớp cá nhân và khám phá các buổi tập sắp mở.',
    primaryCta: { label: 'Đặt lớp ngay', to: '/bookings' },
    shortcuts: [
      {
        label: 'Hồ sơ & Gói tập',
        desc: 'Xem quyền lợi gói hiện tại, đăng ký mới hoặc gia hạn gói hội viên.',
        to: '/memberships',
        icon: CreditCard,
      },
      {
        label: 'Đặt lớp & Lịch học',
        desc: 'Đặt chỗ lớp nhóm, theo dõi danh sách chờ và lịch tập cá nhân.',
        to: '/bookings',
        icon: ShieldCheck,
      },
      {
        label: 'Bộ môn & Cơ sở',
        desc: 'Khám phá danh mục bộ môn, bảng giá và các cơ sở tập luyện.',
        to: '/catalog',
        icon: Dumbbell,
      },
      {
        label: 'Đổi mật khẩu',
        desc: 'Thay đổi mật khẩu đăng nhập để bảo vệ tài khoản.',
        to: '/change-password',
        icon: KeyRound,
      },
    ],
  },
};

function getOccupancyBadge(item: DashboardClassItem): {
  label: string;
  tone: 'emerald' | 'amber' | 'rose';
} {
  if (item.availableSpots <= 0) {
    return { label: 'Hết chỗ', tone: 'rose' };
  }
  if (item.availableSpots <= 3) {
    return { label: `Còn ${item.availableSpots} chỗ`, tone: 'amber' };
  }
  return { label: `Còn ${item.availableSpots} chỗ`, tone: 'emerald' };
}

export function RoleDashboardPage({ expectedRole }: RoleDashboardPageProps) {
  const { user, coachId, refreshUser } = useAuth();
  const [snapshot, setSnapshot] = useState<RoleDashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const config = ROLE_CONFIG[expectedRole];

  const loadSnapshot = useCallback(
    async (signal?: AbortSignal) => {
      setLoadError(null);
      try {
        const data = await fetchRoleDashboardSnapshot(expectedRole, signal);
        if (!signal?.aborted) {
          setSnapshot(data);
        }
      } catch {
        if (!signal?.aborted) {
          setLoadError('Không thể tải dữ liệu tổng quan. Vui lòng thử làm mới.');
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [expectedRole],
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    void loadSnapshot(controller.signal);
    return () => controller.abort();
  }, [loadSnapshot]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.allSettled([refreshUser(), loadSnapshot()]);
    setRefreshing(false);
  };

  const kpiCards = useMemo<DashboardKpiCardProps[]>(() => {
    if (!snapshot) return [];

    if (expectedRole === USER_ROLES.CENTER_MANAGER) {
      return [
        {
          label: 'Hội viên đang hoạt động',
          value: formatNumber(snapshot.activeMembersCount),
          subtitle: `Tổng ${formatNumber(snapshot.totalMembersCount)} tài khoản hội viên`,
          icon: Users,
          tone: 'emerald',
          to: '/users',
        },
        {
          label: 'Lớp học đang mở',
          value: formatNumber(snapshot.availableClasses.length),
          subtitle: `Tỷ lệ lấp đầy ${snapshot.occupancyPercent}% · Còn ${formatNumber(snapshot.totalOpenSeats)} chỗ`,
          icon: CalendarCheck2,
          tone: 'sky',
          to: '/scheduling',
        },
        {
          label: 'Đề xuất lớp chờ duyệt',
          value: formatNumber(snapshot.pendingProposals.length),
          subtitle:
            snapshot.pendingProposals.length > 0
              ? 'Cần xem xét và phê duyệt'
              : 'Đã xử lý toàn bộ đề xuất',
          icon: ClipboardCheck,
          tone: snapshot.pendingProposals.length > 0 ? 'amber' : 'emerald',
          to: '/scheduling',
        },
        {
          label: 'Cơ sở & Danh mục',
          value: `${formatNumber(snapshot.facilitiesCount)} cơ sở`,
          subtitle: `${formatNumber(snapshot.sportsCount)} bộ môn · ${formatNumber(snapshot.packagesCount)} gói tập`,
          icon: Building2,
          tone: 'slate',
          to: '/catalog',
        },
      ];
    }

    if (expectedRole === USER_ROLES.RECEPTIONIST) {
      return [
        {
          label: 'Hội viên đang hoạt động',
          value: formatNumber(snapshot.activeMembersCount),
          subtitle: `Tổng ${formatNumber(snapshot.totalMembersCount)} hồ sơ trên hệ thống`,
          icon: Users,
          tone: 'emerald',
          to: '/front-desk',
        },
        {
          label: 'Lớp đang mở sắp tới',
          value: formatNumber(snapshot.availableClasses.length),
          subtitle: `Tổng ${formatNumber(snapshot.totalOpenSeats)} chỗ còn trống`,
          icon: CalendarCheck2,
          tone: 'sky',
          to: '/bookings',
        },
        {
          label: 'Gói hội viên hiện hành',
          value: formatNumber(snapshot.packagesCount),
          subtitle: 'Sẵn sàng tư vấn và kích hoạt tại quầy',
          icon: CreditCard,
          tone: 'slate',
          to: '/memberships',
        },
        {
          label: 'Cơ sở đang vận hành',
          value: formatNumber(snapshot.facilitiesCount),
          subtitle: `${formatNumber(snapshot.activeCoachesCount)} huấn luyện viên đang hoạt động`,
          icon: Building2,
          tone: 'emerald',
          to: '/catalog',
        },
      ];
    }

    if (expectedRole === USER_ROLES.COACH) {
      const pendingCount = snapshot.myProposals.filter(
        (item) => item.approvalStatus.toLowerCase() === 'pending',
      ).length;
      const approvedCount = snapshot.myProposals.filter(
        (item) => item.approvalStatus.toLowerCase() === 'approved',
      ).length;
      const myUpcomingEnrolled = snapshot.availableClasses
        .filter((item) => (coachId ? item.coachId === coachId : false))
        .reduce((sum, item) => sum + item.currentEnrolled, 0);

      return [
        {
          label: 'Buổi dạy sắp tới',
          value: formatNumber(snapshot.personalSchedule.length),
          subtitle: 'Theo lịch giảng dạy cá nhân',
          icon: CalendarClock,
          tone: 'emerald',
          to: '/bookings',
        },
        {
          label: 'Đề xuất đang chờ duyệt',
          value: formatNumber(pendingCount),
          subtitle: pendingCount > 0 ? 'Đang chờ quản lý xác nhận' : 'Không có đề xuất tồn đọng',
          icon: ClipboardCheck,
          tone: pendingCount > 0 ? 'amber' : 'slate',
          to: '/scheduling',
        },
        {
          label: 'Đề xuất đã được duyệt',
          value: formatNumber(approvedCount),
          subtitle: `Tổng ${formatNumber(snapshot.myProposals.length)} đề xuất đã gửi`,
          icon: CheckCircle2,
          tone: 'sky',
          to: '/scheduling',
        },
        {
          label: 'Học viên đã đăng ký',
          value: formatNumber(myUpcomingEnrolled),
          subtitle: 'Trên các lớp sắp diễn ra của bạn',
          icon: Users,
          tone: 'slate',
          to: '/bookings',
        },
      ];
    }

    // MEMBER
    const confirmedCount = snapshot.personalSchedule.filter(
      (entry) => entry.bookingStatus === 1,
    ).length;
    const waitlistCount = snapshot.personalSchedule.filter(
      (entry) => entry.bookingStatus === 2,
    ).length;

    return [
      {
        label: 'Gói hội viên hiện tại',
        value: snapshot.activeSubscription?.packageName ?? 'Chưa kích hoạt',
        subtitle: snapshot.activeSubscription
          ? `Hiệu lực đến ${formatDate(snapshot.activeSubscription.endDate)}`
          : 'Chọn gói tập để bắt đầu đặt lớp',
        icon: CreditCard,
        tone: snapshot.activeSubscription ? 'emerald' : 'amber',
        to: '/memberships',
      },
      {
        label: 'Lớp đã xác nhận',
        value: formatNumber(confirmedCount),
        subtitle: 'Buổi tập sắp diễn ra của bạn',
        icon: CalendarCheck2,
        tone: 'sky',
        to: '/bookings',
      },
      {
        label: 'Đang trong hàng chờ',
        value: formatNumber(waitlistCount),
        subtitle: waitlistCount > 0 ? 'Tự động đôn khi có chỗ trống' : 'Chưa có lớp trong danh sách chờ',
        icon: Clock,
        tone: waitlistCount > 0 ? 'amber' : 'slate',
        to: '/bookings',
      },
      {
        label: 'Lớp đang mở đăng ký',
        value: formatNumber(snapshot.availableClasses.length),
        subtitle: `Còn ${formatNumber(snapshot.totalOpenSeats)} chỗ trống toàn hệ thống`,
        icon: Dumbbell,
        tone: 'emerald',
        to: '/bookings',
      },
    ];
  }, [coachId, expectedRole, snapshot]);

  const upcomingTableItems = useMemo(
    () => (snapshot?.availableClasses ?? []).slice(0, 6),
    [snapshot?.availableClasses],
  );

  const classById = useMemo(() => {
    const map = new Map<string, DashboardClassItem>();
    for (const item of snapshot?.availableClasses ?? []) {
      map.set(item.id, item);
    }
    return map;
  }, [snapshot?.availableClasses]);

  const isPersonalScheduleRole =
    expectedRole === USER_ROLES.COACH || expectedRole === USER_ROLES.MEMBER;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={config.eyebrow}
        title={`Xin chào, ${user?.fullName ?? 'Thành viên'}`}
        subtitle={config.subtitle}
        badge={<StatusBadge tone="emerald">{ROLE_LABELS[expectedRole]}</StatusBadge>}
        actions={
          <>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-60"
            >
              <RefreshCw
                aria-hidden="true"
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              />
              {refreshing ? 'Đang cập nhật…' : 'Làm mới dữ liệu'}
            </button>
            <Link
              to={config.primaryCta.to}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
            >
              {config.primaryCta.label}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </>
        }
      />

      {loadError ? <AlertBanner variant="error" message={loadError} /> : null}
      {!loadError && snapshot?.hadPartialError ? (
        <AlertBanner
          variant="info"
          message="Một số dữ liệu phụ chưa thể đồng bộ lúc này. Bạn có thể bấm Làm mới dữ liệu để thử lại."
        />
      ) : null}

      {/* KPI Cards */}
      {loading ? (
        <KpiCardsSkeleton count={4} />
      ) : (
        <section aria-label="Chỉ số tổng quan" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpiCards.map((card) => (
            <DashboardKpiCard key={card.label} {...card} />
          ))}
        </section>
      )}

      {/* Main Operational 12-Col Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Live Schedule / Upcoming Classes Table */}
        <section className="lg:col-span-7">
          {loading ? (
            <TableSkeleton rows={5} columns={4} />
          ) : isPersonalScheduleRole && (snapshot?.personalSchedule.length ?? 0) > 0 ? (
            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    {expectedRole === USER_ROLES.COACH
                      ? 'Lịch giảng dạy sắp tới'
                      : 'Lịch tập sắp tới của bạn'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Hiển thị các buổi học gần nhất đã được ghi nhận trên hệ thống.
                  </p>
                </div>
                <Link
                  to="/bookings"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 transition-colors hover:text-emerald-800"
                >
                  Xem tất cả
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="divide-y divide-slate-100">
                {snapshot!.personalSchedule.slice(0, 6).map((entry) => {
                  const detail = classById.get(entry.classId);
                  const isWaiting = entry.bookingStatus === 2;
                  return (
                    <div
                      key={`${entry.classId}-${entry.startsAt}`}
                      className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-display text-sm font-bold text-slate-900">
                            {entry.className}
                          </p>
                          {expectedRole === USER_ROLES.MEMBER ? (
                            <StatusBadge tone={isWaiting ? 'amber' : 'emerald'} dot>
                              {isWaiting ? 'Hàng chờ' : 'Đã xác nhận'}
                            </StatusBadge>
                          ) : null}
                        </div>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {formatDate(entry.startsAt)} · {formatTimeRange(entry.startsAt, entry.endsAt)}
                          {detail?.facilityName ? ` · ${detail.facilityName}` : ''}
                          {detail?.room ? ` (${detail.room})` : ''}
                        </p>
                      </div>

                      {detail ? (
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-semibold text-slate-700 tabular-nums">
                            {detail.currentEnrolled}/{detail.capacity} học viên
                          </p>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    {expectedRole === USER_ROLES.MEMBER
                      ? 'Lớp học đang mở đăng ký'
                      : 'Lịch lớp sắp diễn ra & sĩ số'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Theo dõi thời gian, cơ sở và mức độ lấp đầy theo thời gian thực.
                  </p>
                </div>
                <Link
                  to={expectedRole === USER_ROLES.CENTER_MANAGER ? '/scheduling' : '/bookings'}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 transition-colors hover:text-emerald-800"
                >
                  Xem toàn bộ
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {upcomingTableItems.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    compact
                    icon={CalendarDays}
                    title="Chưa có lớp học mở sắp tới"
                    description="Hiện chưa có lịch lớp khả dụng trong thời gian tới."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      <tr>
                        <th className="px-5 py-3">Lớp học</th>
                        <th className="px-4 py-3">Thời gian</th>
                        <th className="px-4 py-3">Sĩ số</th>
                        <th className="px-5 py-3 text-right">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {upcomingTableItems.map((item) => {
                        const pct =
                          item.capacity > 0
                            ? Math.min(100, Math.round((item.currentEnrolled / item.capacity) * 100))
                            : 0;
                        const badge = getOccupancyBadge(item);
                        return (
                          <tr key={item.id} className="transition-colors hover:bg-slate-50/70">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-slate-900">{item.className}</p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {[item.sportName, item.coachName].filter(Boolean).join(' · ') || 'Lớp nhóm'}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-xs whitespace-nowrap text-slate-600 tabular-nums">
                              <p className="font-medium text-slate-800">{formatDate(item.scheduleTime)}</p>
                              <p className="text-slate-500">{formatTimeRange(item.scheduleTime, item.endsAt)}</p>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="w-24 space-y-1">
                                <p className="text-xs font-semibold text-slate-700 tabular-nums">
                                  {item.currentEnrolled}/{item.capacity}
                                </p>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className={`h-full rounded-full ${
                                      pct >= 90
                                        ? 'bg-rose-500'
                                        : pct >= 70
                                          ? 'bg-amber-500'
                                          : 'bg-emerald-500'
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right 5 Cols: Sport Distribution + Role Spotlight */}
        <aside className="space-y-6 lg:col-span-5">
          {/* Role Spotlight Card */}
          {expectedRole === USER_ROLES.MEMBER ? (
            <div className="rounded-2xl bg-slate-900 p-6 text-white shadow-md">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-wider text-emerald-400 uppercase">
                  Thẻ hội viên của bạn
                </span>
                {user?.memberCode ? (
                  <span className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300">
                    {user.memberCode}
                  </span>
                ) : null}
              </div>

              <p className="mt-3 font-display text-xl font-extrabold">
                {snapshot?.activeSubscription?.packageName ?? 'Chưa có gói tập hiệu lực'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {snapshot?.activeSubscription
                  ? `Hiệu lực đến ngày ${formatDate(snapshot.activeSubscription.endDate)}. Bạn có thể đặt lịch các lớp phù hợp bất kỳ lúc nào.`
                  : 'Đăng ký gói hội viên để mở khóa quyền lợi đặt lớp nhóm và luyện tập tại các cơ sở SmartGym.'}
              </p>

              <Link
                to="/memberships"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                {snapshot?.activeSubscription ? 'Quản lý gói hội viên' : 'Chọn gói tập ngay'}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="surface-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Phân bổ lớp mở theo bộ môn
                </h2>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {formatNumber(snapshot?.availableClasses.length ?? 0)} lớp
                </span>
              </div>

              {!snapshot || snapshot.sportBreakdown.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  Chưa có dữ liệu lớp đang mở để thống kê phân bổ bộ môn.
                </p>
              ) : (
                <div className="mt-4 space-y-3.5">
                  {snapshot.sportBreakdown.map((item) => (
                    <div key={item.sportName} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{item.sportName}</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {item.classCount} lớp ({item.percentage}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${Math.max(item.percentage, 4)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quick Role Shortcuts */}
          <div className="surface-card p-5">
            <h2 className="font-display text-sm font-bold text-slate-900">Thao tác nhanh</h2>
            <div className="mt-3.5 space-y-2.5">
              {config.shortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to + item.label}
                    to={item.to}
                    className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700 shadow-2xs ring-1 ring-slate-200/80 transition-colors group-hover:bg-emerald-600 group-hover:text-white group-hover:ring-emerald-600">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">{item.label}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{item.desc}</p>
                      </div>
                    </div>
                    <ArrowRight
                      aria-hidden="true"
                      className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600"
                    />
                  </Link>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
