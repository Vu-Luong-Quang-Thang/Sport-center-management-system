import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Dumbbell,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertBanner,
  EmptyState,
  KpiCardsSkeleton,
  PageHeader,
  StatusBadge,
  type BadgeTone,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { BookingStatus } from '@/features/enrollment/types/booking';
import { formatDate, formatDateTime, formatVnd } from '@/lib/formatters';
import { ROLE_LABELS, USER_ROLES, normalizeRole, type UserRole } from '@/lib/roles';
import { fetchRoleDashboardSnapshot, type DashboardSnapshot } from '../api/dashboardApi';
import { DashboardKpiCard, type KpiTone } from '../components/DashboardKpiCard';

interface RoleDashboardPageProps {
  expectedRole: UserRole;
}

interface RoleConfig {
  greetingTitle: string;
  subtitle: string;
  primaryCta: { label: string; to: string };
  shortcuts: Array<{
    label: string;
    desc: string;
    to: string;
    icon: typeof Users;
  }>;
}

const ROLE_CONFIGS: Record<UserRole, RoleConfig> = {
  [USER_ROLES.CENTER_MANAGER]: {
    greetingTitle: 'Tổng quan vận hành trung tâm',
    subtitle: 'Theo dõi nhân sự, công suất lớp học, đề xuất từ huấn luyện viên và danh mục dịch vụ.',
    primaryCta: { label: 'Quản lý lịch lớp', to: '/scheduling' },
    shortcuts: [
      {
        label: 'Quản lý tài khoản',
        desc: 'Tạo nhân sự, phân quyền và quản lý trạng thái hoạt động.',
        to: '/users',
        icon: Users,
      },
      {
        label: 'Bộ môn & Cơ sở',
        desc: 'Cấu hình bộ môn, phòng tập, chuyên môn HLV và bảng giá.',
        to: '/catalog',
        icon: Building2,
      },
      {
        label: 'Lịch lớp & Phê duyệt',
        desc: 'Mở lớp định kỳ và phê duyệt đề xuất giảng dạy từ HLV.',
        to: '/scheduling',
        icon: CalendarDays,
      },
      {
        label: 'Gói tập & Hội viên',
        desc: 'Cập nhật gói thành viên và theo dõi trạng thái đăng ký.',
        to: '/memberships',
        icon: CreditCard,
      },
    ],
  },
  [USER_ROLES.RECEPTIONIST]: {
    greetingTitle: 'Bảng điều phối quầy lễ tân',
    subtitle: 'Hỗ trợ đăng ký hội viên mới, tra cứu bảng giá gói tập và theo dõi chỗ trống các lớp học.',
    primaryCta: { label: 'Đăng ký khách tại quầy', to: '/front-desk' },
    shortcuts: [
      {
        label: 'Đăng ký tại quầy',
        desc: 'Tạo hồ sơ hội viên và kích hoạt gói tập nhanh tại quầy.',
        to: '/front-desk',
        icon: UserCheck,
      },
      {
        label: 'Hồ sơ & Gói tập',
        desc: 'Tra cứu quyền lợi gói tập, hỗ trợ gia hạn hoặc hủy gói.',
        to: '/memberships',
        icon: CreditCard,
      },
      {
        label: 'Đặt lớp & Lịch học',
        desc: 'Hỗ trợ đặt chỗ cho hội viên và theo dõi sĩ số từng lớp.',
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
    greetingTitle: 'Không gian giảng dạy huấn luyện viên',
    subtitle: 'Theo dõi lịch lớp sắp tới, trạng thái đề xuất mở lớp và danh mục bộ môn phụ trách.',
    primaryCta: { label: 'Gửi đề xuất mở lớp', to: '/scheduling' },
    shortcuts: [
      {
        label: 'Lịch lớp & Đề xuất',
        desc: 'Đề xuất mở lớp định kỳ và theo dõi tiến độ phê duyệt.',
        to: '/scheduling',
        icon: CalendarDays,
      },
      {
        label: 'Lịch dạy & Học viên',
        desc: 'Xem lịch giảng dạy theo tuần và danh sách học viên.',
        to: '/bookings',
        icon: ShieldCheck,
      },
      {
        label: 'Bộ môn & Cơ sở',
        desc: 'Tra cứu cơ sở tập luyện và các bộ môn đang hoạt động.',
        to: '/catalog',
        icon: Building2,
      },
      {
        label: 'Đổi mật khẩu',
        desc: 'Bảo vệ tài khoản huấn luyện viên bằng mật khẩu mới.',
        to: '/change-password',
        icon: KeyRound,
      },
    ],
  },
  [USER_ROLES.MEMBER]: {
    greetingTitle: 'Không gian tập luyện cá nhân',
    subtitle: 'Kiểm tra thời hạn gói tập, lịch lớp đã đăng ký và khám phá các lớp nhóm sắp khai giảng.',
    primaryCta: { label: 'Đặt lịch lớp nhóm', to: '/bookings' },
    shortcuts: [
      {
        label: 'Hồ sơ & Gói tập',
        desc: 'Xem thời hạn gói tập, đăng ký mới hoặc gia hạn trực tuyến.',
        to: '/memberships',
        icon: CreditCard,
      },
      {
        label: 'Đặt lớp & Lịch học',
        desc: 'Đặt chỗ lớp học, vào danh sách chờ và theo dõi lịch cá nhân.',
        to: '/bookings',
        icon: ShieldCheck,
      },
      {
        label: 'Bộ môn & Cơ sở',
        desc: 'Khám phá các bộ môn thể thao, cơ sở và bảng giá tham khảo.',
        to: '/catalog',
        icon: Building2,
      },
      {
        label: 'Đổi mật khẩu',
        desc: 'Thay đổi mật khẩu đăng nhập tài khoản hội viên.',
        to: '/change-password',
        icon: KeyRound,
      },
    ],
  },
};

function getProposalBadge(status: string): { label: string; tone: BadgeTone } {
  const normalized = status.toLowerCase();
  if (normalized === 'approved') return { label: 'Đã duyệt', tone: 'emerald' };
  if (normalized === 'rejected') return { label: 'Từ chối', tone: 'rose' };
  if (normalized === 'withdrawn') return { label: 'Đã rút', tone: 'slate' };
  return { label: 'Chờ duyệt', tone: 'amber' };
}

function getBookingStatusBadge(status: BookingStatus | null): { label: string; tone: BadgeTone } {
  if (status === BookingStatus.Confirmed) return { label: 'Đã xác nhận', tone: 'emerald' };
  if (status === BookingStatus.Waiting) return { label: 'Danh sách chờ', tone: 'amber' };
  if (status === BookingStatus.Pending) return { label: 'Chờ xử lý', tone: 'sky' };
  return { label: 'Đã xếp lịch', tone: 'slate' };
}

function getOccupancyBarColor(percent: number): string {
  if (percent >= 90) return 'bg-rose-500';
  if (percent >= 70) return 'bg-amber-500';
  return 'bg-emerald-600';
}

export function RoleDashboardPage({ expectedRole }: RoleDashboardPageProps) {
  const { user, refreshUser } = useAuth();
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const config = ROLE_CONFIGS[expectedRole];

  const loadDashboardData = useCallback(
    async (isManualRefresh = false) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const currentRequestId = ++requestIdRef.current;

      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const [data] = await Promise.all([
          fetchRoleDashboardSnapshot(expectedRole, controller.signal),
          isManualRefresh ? refreshUser() : Promise.resolve(),
        ]);

        if (currentRequestId !== requestIdRef.current) {
          return;
        }
        setSnapshot(data);
        if (isManualRefresh && data.failedRequests === 0) {
          toast.success('Đã cập nhật dữ liệu tổng quan mới nhất.');
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (currentRequestId === requestIdRef.current) {
          setSnapshot(null);
        }
      } finally {
        if (currentRequestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [expectedRole, refreshUser],
  );

  useEffect(() => {
    void loadDashboardData(false);
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadDashboardData]);

  const derived = useMemo(() => {
    const now = Date.now();
    const classSource = snapshot?.classes ?? snapshot?.availableClasses ?? [];
    const activeUpcomingClasses = [...classSource]
      .filter((item) => item.status && new Date(item.endsAt).getTime() >= now)
      .sort((a, b) => new Date(a.scheduleTime).getTime() - new Date(b.scheduleTime).getTime());

    const totalCapacity = activeUpcomingClasses.reduce(
      (sum, item) => sum + Math.max(0, item.capacity),
      0,
    );
    const totalEnrolled = activeUpcomingClasses.reduce(
      (sum, item) => sum + Math.max(0, item.currentEnrolled),
      0,
    );
    const avgOccupancy = totalCapacity > 0 ? Math.round((totalEnrolled / totalCapacity) * 100) : 0;

    const sportMap = new Map<
      string,
      { sportName: string; classes: number; enrolled: number; capacity: number }
    >();
    for (const item of activeUpcomingClasses) {
      const sportName = item.sportName?.trim() || 'Chưa phân loại';
      const existing = sportMap.get(sportName) ?? {
        sportName,
        classes: 0,
        enrolled: 0,
        capacity: 0,
      };
      existing.classes += 1;
      existing.enrolled += Math.max(0, item.currentEnrolled);
      existing.capacity += Math.max(0, item.capacity);
      sportMap.set(sportName, existing);
    }
    const sportBreakdown = [...sportMap.values()]
      .sort((a, b) => b.classes - a.classes || b.enrolled - a.enrolled)
      .slice(0, 5);

    const users = snapshot?.users ?? [];
    let memberCount = 0;
    let coachCount = 0;
    let receptionistCount = 0;
    let activeUserCount = 0;
    for (const account of users) {
      if (account.isActive) activeUserCount += 1;
      const parsedRole = normalizeRole(account.role);
      if (parsedRole === USER_ROLES.MEMBER) memberCount += 1;
      else if (parsedRole === USER_ROLES.COACH) coachCount += 1;
      else if (parsedRole === USER_ROLES.RECEPTIONIST) receptionistCount += 1;
    }

    const subscriptions = snapshot?.mySubscriptions ?? [];
    const activeSubscription =
      subscriptions.find((sub) => sub.isActive && new Date(sub.endDate).getTime() >= now) ??
      subscriptions.find((sub) => sub.isActive) ??
      null;

    let remainingDays: number | null = null;
    let subscriptionProgress = 0;
    if (activeSubscription) {
      const startMs = new Date(activeSubscription.startDate).getTime();
      const endMs = new Date(activeSubscription.endDate).getTime();
      if (!Number.isNaN(endMs)) {
        remainingDays = Math.max(0, Math.ceil((endMs - now) / (1000 * 60 * 60 * 24)));
        if (!Number.isNaN(startMs) && endMs > startMs) {
          const elapsed = Math.min(endMs - startMs, Math.max(0, now - startMs));
          subscriptionProgress = Math.round(((endMs - startMs - elapsed) / (endMs - startMs)) * 100);
        }
      }
    }

    const personalSchedule = [...(snapshot?.personalSchedule ?? [])]
      .filter((entry) => new Date(entry.endsAt).getTime() >= now)
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

    const myProposals = snapshot?.myProposals ?? [];
    const approvedProposals = myProposals.filter(
      (p) => p.approvalStatus.toLowerCase() === 'approved',
    ).length;
    const pendingMyProposals = myProposals.filter(
      (p) => p.approvalStatus.toLowerCase() === 'pending',
    ).length;
    const rejectedProposals = myProposals.filter(
      (p) => p.approvalStatus.toLowerCase() === 'rejected',
    ).length;

    const activePackages = (snapshot?.packages ?? []).filter((pkg) => pkg.isActive);
    const activeSports = (snapshot?.sports ?? []).filter((sport) => sport.isActive);
    const activeFacilities = (snapshot?.facilities ?? []).filter((facility) => facility.isActive);

    return {
      activeUpcomingClasses,
      avgOccupancy,
      totalEnrolled,
      totalCapacity,
      sportBreakdown,
      usersCount: snapshot?.users ? users.length : null,
      activeUserCount,
      memberCount,
      coachCount,
      receptionistCount,
      activeSubscription,
      remainingDays,
      subscriptionProgress,
      personalSchedule,
      myProposals,
      approvedProposals,
      pendingMyProposals,
      rejectedProposals,
      pendingManagerProposals: snapshot?.pendingProposals ?? [],
      activePackages,
      activeSports,
      activeFacilities,
    };
  }, [snapshot]);

  const kpiCards = useMemo<
    Array<{
      label: string;
      value: string;
      hint: string;
      badge?: string;
      tone: KpiTone;
      icon: typeof Users;
    }>
  >(() => {
    if (expectedRole === USER_ROLES.CENTER_MANAGER) {
      const pendingCount = snapshot?.pendingProposals ? derived.pendingManagerProposals.length : null;
      return [
        {
          label: 'Tổng tài khoản hệ thống',
          value: derived.usersCount !== null ? String(derived.usersCount) : '—',
          badge: derived.usersCount !== null ? `${derived.memberCount} hội viên` : undefined,
          hint: derived.usersCount !== null ? `${derived.activeUserCount} đang hoạt động` : 'Chưa có dữ liệu',
          tone: 'emerald',
          icon: Users,
        },
        {
          label: 'Lớp học sắp diễn ra',
          value: snapshot?.classes ? String(derived.activeUpcomingClasses.length) : '—',
          badge: snapshot?.classes ? `${derived.avgOccupancy}% lấp đầy` : undefined,
          hint: snapshot?.classes ? `${derived.totalEnrolled}/${derived.totalCapacity} lượt đăng ký` : 'Chưa có dữ liệu',
          tone: 'sky',
          icon: CalendarDays,
        },
        {
          label: 'Đề xuất chờ phê duyệt',
          value: pendingCount !== null ? String(pendingCount) : '—',
          badge:
            pendingCount !== null
              ? pendingCount > 0
                ? 'Cần xem xét'
                : 'Đã xử lý hết'
              : undefined,
          hint: 'Yêu cầu mở lớp từ huấn luyện viên',
          tone: pendingCount && pendingCount > 0 ? 'amber' : 'emerald',
          icon: CalendarClock,
        },
        {
          label: 'Danh mục đang vận hành',
          value: snapshot?.sports ? String(derived.activeSports.length) : '—',
          badge: snapshot?.facilities ? `${derived.activeFacilities.length} cơ sở` : undefined,
          hint: snapshot?.packages ? `${derived.activePackages.length} gói tập mở bán` : 'Bộ môn hoạt động',
          tone: 'slate',
          icon: Building2,
        },
      ];
    }

    if (expectedRole === USER_ROLES.RECEPTIONIST) {
      const openSeats = derived.activeUpcomingClasses.reduce(
        (sum, item) => sum + Math.max(0, item.availableSpots),
        0,
      );
      return [
        {
          label: 'Lớp mở đăng ký sắp tới',
          value: snapshot?.availableClasses ? String(derived.activeUpcomingClasses.length) : '—',
          badge: snapshot?.availableClasses ? `${openSeats} chỗ trống` : undefined,
          hint: 'Sẵn sàng hỗ trợ đặt lớp tại quầy',
          tone: 'emerald',
          icon: CalendarCheck2,
        },
        {
          label: 'Gói tập đang mở bán',
          value: snapshot?.packages ? String(derived.activePackages.length) : '—',
          badge: 'Đang hiệu lực',
          hint: 'Áp dụng cho đăng ký mới & gia hạn',
          tone: 'sky',
          icon: CreditCard,
        },
        {
          label: 'Bộ môn & Cơ sở hoạt động',
          value: snapshot?.sports ? String(derived.activeSports.length) : '—',
          badge: snapshot?.facilities ? `${derived.activeFacilities.length} cơ sở` : undefined,
          hint: 'Đồng bộ từ danh mục trung tâm',
          tone: 'slate',
          icon: Building2,
        },
        {
          label: 'Tỷ lệ lấp đầy lớp hiện tại',
          value: snapshot?.availableClasses ? `${derived.avgOccupancy}%` : '—',
          badge: snapshot?.availableClasses ? `${derived.totalEnrolled} học viên` : undefined,
          hint: 'Tính trên các lớp sắp diễn ra',
          tone: derived.avgOccupancy >= 85 ? 'amber' : 'emerald',
          icon: Users,
        },
      ];
    }

    if (expectedRole === USER_ROLES.COACH) {
      return [
        {
          label: 'Buổi dạy sắp diễn ra',
          value: snapshot?.personalSchedule ? String(derived.personalSchedule.length) : '—',
          badge: derived.personalSchedule.length > 0 ? 'Đã phân công' : 'Chưa có lịch mới',
          hint: 'Lịch giảng dạy được phê duyệt',
          tone: 'emerald',
          icon: CalendarDays,
        },
        {
          label: 'Đề xuất đang chờ duyệt',
          value: snapshot?.myProposals ? String(derived.pendingMyProposals) : '—',
          badge: derived.pendingMyProposals > 0 ? 'Chờ quản lý' : 'Ổn định',
          hint: `Tổng ${derived.myProposals.length} đề xuất đã gửi`,
          tone: derived.pendingMyProposals > 0 ? 'amber' : 'slate',
          icon: CalendarClock,
        },
        {
          label: 'Đề xuất đã được duyệt',
          value: snapshot?.myProposals ? String(derived.approvedProposals) : '—',
          badge: derived.rejectedProposals > 0 ? `${derived.rejectedProposals} từ chối` : 'Đã xác nhận',
          hint: 'Lớp đã sẵn sàng mở cho hội viên',
          tone: 'sky',
          icon: CheckCircle2,
        },
        {
          label: 'Bộ môn tại trung tâm',
          value: snapshot?.sports ? String(derived.activeSports.length) : '—',
          badge: snapshot?.availableClasses
            ? `${derived.activeUpcomingClasses.length} lớp mở`
            : undefined,
          hint: 'Hệ thống bộ môn đang vận hành',
          tone: 'slate',
          icon: Dumbbell,
        },
      ];
    }

    return [
      {
        label: 'Trạng thái gói tập',
        value: snapshot?.mySubscriptions
          ? derived.activeSubscription
            ? `${derived.remainingDays ?? 0} ngày`
            : 'Chưa có'
          : '—',
        badge: derived.activeSubscription ? 'Đang hiệu lực' : 'Cần đăng ký',
        hint: derived.activeSubscription
          ? derived.activeSubscription.packageName ?? 'Gói thành viên'
          : 'Đăng ký gói để đặt lớp nhóm',
        tone: derived.activeSubscription ? 'emerald' : 'amber',
        icon: CreditCard,
      },
      {
        label: 'Lịch tập cá nhân sắp tới',
        value: snapshot?.personalSchedule ? String(derived.personalSchedule.length) : '—',
        badge: derived.personalSchedule.length > 0 ? 'Đã giữ chỗ' : 'Trống lịch',
        hint: 'Bao gồm lớp đã xác nhận & chờ',
        tone: 'sky',
        icon: CalendarCheck2,
      },
      {
        label: 'Lớp nhóm đang mở chỗ',
        value: snapshot?.availableClasses
          ? String(derived.activeUpcomingClasses.filter((c) => c.availableSpots > 0).length)
          : '—',
        badge: snapshot?.availableClasses
          ? `${derived.activeUpcomingClasses.length} lớp sắp tới`
          : undefined,
        hint: 'Đặt chỗ trực tuyến ngay lập tức',
        tone: 'emerald',
        icon: Dumbbell,
      },
      {
        label: 'Gói thành viên khả dụng',
        value: snapshot?.packages ? String(derived.activePackages.length) : '—',
        badge: 'Minh bạch giá',
        hint: 'Linh hoạt theo tháng hoặc theo năm',
        tone: 'slate',
        icon: ShieldCheck,
      },
    ];
  }, [derived, expectedRole, snapshot]);

  const showOfflineWarning =
    !loading && snapshot !== null && snapshot.failedRequests > 0 && snapshot.errorMessage;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Xin chào, ${user?.fullName ?? ROLE_LABELS[expectedRole]}`}
        title={config.greetingTitle}
        subtitle={config.subtitle}
        actions={
          <>
            <button
              type="button"
              onClick={() => void loadDashboardData(true)}
              disabled={refreshing || loading}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 text-slate-500 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Đang cập nhật…' : 'Làm mới'}</span>
            </button>

            <Link
              to={config.primaryCta.to}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
            >
              <span>{config.primaryCta.label}</span>
            </Link>
          </>
        }
      />

      {showOfflineWarning ? (
        <div role="status" aria-live="polite">
          <AlertBanner
            variant="error"
            title="Một phần dữ liệu tổng quan chưa thể tải"
            message={snapshot.errorMessage ?? 'Vui lòng kiểm tra kết nối máy chủ và thử làm mới.'}
          />
        </div>
      ) : null}

      <section aria-label="Chỉ số tổng quan">
        {loading ? (
          <KpiCardsSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpiCards.map((card) => (
              <DashboardKpiCard
                key={card.label}
                label={card.label}
                value={card.value}
                hint={card.hint}
                badge={card.badge}
                tone={card.tone}
                icon={card.icon}
              />
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {expectedRole === USER_ROLES.COACH
                    ? 'Lịch giảng dạy sắp tới'
                    : expectedRole === USER_ROLES.MEMBER
                      ? 'Lịch tập cá nhân sắp tới'
                      : 'Lớp học sắp diễn ra & công suất'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {expectedRole === USER_ROLES.COACH
                    ? 'Các buổi lớp được phân công theo thứ tự thời gian gần nhất.'
                    : expectedRole === USER_ROLES.MEMBER
                      ? 'Các lớp nhóm bạn đã xác nhận giữ chỗ hoặc đang trong danh sách chờ.'
                      : 'Theo dõi thời gian, huấn luyện viên và tỷ lệ lấp đầy thực tế của từng lớp.'}
                </p>
              </div>
              <Link
                to={expectedRole === USER_ROLES.CENTER_MANAGER ? '/scheduling' : '/bookings'}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <span>Xem toàn bộ</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="mt-4 space-y-3" aria-hidden="true">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-3.5"
                  >
                    <div className="space-y-2">
                      <div className="h-4 w-44 animate-pulse rounded bg-slate-200/80" />
                      <div className="h-3 w-32 animate-pulse rounded bg-slate-100" />
                    </div>
                    <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : expectedRole === USER_ROLES.COACH || expectedRole === USER_ROLES.MEMBER ? (
              derived.personalSchedule.length === 0 ? (
                <EmptyState
                  className="mt-5"
                  icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
                  title={
                    expectedRole === USER_ROLES.COACH
                      ? 'Chưa có buổi giảng dạy nào sắp tới'
                      : 'Bạn chưa đặt lịch lớp nhóm nào'
                  }
                  description={
                    expectedRole === USER_ROLES.COACH
                      ? 'Hãy đề xuất mở lớp mới hoặc kiểm tra lại lịch dạy theo tuần.'
                      : 'Khám phá danh sách lớp đang mở chỗ để giữ suất tập luyện phù hợp.'
                  }
                  actionSlot={
                    <Link
                      to={expectedRole === USER_ROLES.COACH ? '/scheduling' : '/bookings'}
                      className="inline-flex min-h-10 items-center rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                    >
                      {expectedRole === USER_ROLES.COACH ? 'Đề xuất lớp mới' : 'Khám phá lớp đang mở'}
                    </Link>
                  }
                />
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {derived.personalSchedule.slice(0, 6).map((entry) => {
                    const badge = getBookingStatusBadge(entry.bookingStatus);
                    return (
                      <div
                        key={`${entry.classId}-${entry.startsAt}`}
                        className="flex flex-col justify-between gap-3 py-3.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {entry.className}
                          </p>
                          <p className="flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                            <span>
                              {formatDateTime(entry.startsAt)} — {formatDateTime(entry.endsAt)}
                            </span>
                          </p>
                        </div>
                        <StatusBadge tone={badge.tone} className="self-start sm:self-center">
                          {badge.label}
                        </StatusBadge>
                      </div>
                    );
                  })}
                </div>
              )
            ) : derived.activeUpcomingClasses.length === 0 ? (
              <EmptyState
                className="mt-5"
                icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
                title="Chưa có lớp học nào sắp diễn ra"
                description="Tạo lịch lớp định kỳ mới hoặc kiểm tra danh sách đề xuất từ huấn luyện viên."
                actionSlot={
                  <Link
                    to="/scheduling"
                    className="inline-flex min-h-10 items-center rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    Tạo lịch lớp mới
                  </Link>
                }
              />
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Lớp học & Bộ môn</th>
                      <th className="px-3 py-2.5 font-semibold">Thời gian</th>
                      <th className="px-3 py-2.5 font-semibold">Huấn luyện viên</th>
                      <th className="py-2.5 pl-3 text-right font-semibold">Sĩ số</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {derived.activeUpcomingClasses.slice(0, 6).map((item) => {
                      const pct =
                        item.capacity > 0
                          ? Math.min(100, Math.round((item.currentEnrolled / item.capacity) * 100))
                          : 0;
                      return (
                        <tr key={item.id} className="transition-colors hover:bg-slate-50/80">
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-slate-900">{item.className}</p>
                            <p className="text-xs text-slate-500">
                              {[item.sportName, item.room || item.facilityName]
                                .filter(Boolean)
                                .join(' · ') || 'Lớp nhóm'}
                            </p>
                          </td>
                          <td className="px-3 py-3 text-xs font-medium text-slate-700 tabular-nums">
                            {formatDateTime(item.scheduleTime)}
                          </td>
                          <td className="px-3 py-3 text-xs text-slate-600">
                            {item.coachName ?? 'Chưa phân công'}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <div className="inline-flex flex-col items-end gap-1">
                              <span className="text-xs font-semibold text-slate-900 tabular-nums">
                                {item.currentEnrolled}/{item.capacity}{' '}
                                <span className="font-normal text-slate-500">({pct}%)</span>
                              </span>
                              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full ${getOccupancyBarColor(pct)}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  {expectedRole === USER_ROLES.MEMBER
                    ? 'Lớp nhóm mở chỗ nổi bật'
                    : 'Phân bổ công suất theo bộ môn'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {expectedRole === USER_ROLES.MEMBER
                    ? 'Các lớp còn chỗ trống trong lịch trung tâm để bạn đăng ký nhanh.'
                    : 'Tổng hợp số lớp và lượng học viên đăng ký theo từng bộ môn đang mở.'}
                </p>
              </div>
              <Link
                to={expectedRole === USER_ROLES.MEMBER ? '/bookings' : '/catalog'}
                className="rounded px-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                {expectedRole === USER_ROLES.MEMBER ? 'Đến lịch đặt lớp' : 'Xem bộ môn'}
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3" aria-hidden="true">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="h-3.5 w-40 animate-pulse rounded bg-slate-200/80" />
                    <div className="h-2.5 w-full animate-pulse rounded-full bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : expectedRole === USER_ROLES.MEMBER ? (
              derived.activeUpcomingClasses.filter((c) => c.availableSpots > 0).length === 0 ? (
                <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                  Hiện chưa có lớp nhóm mới mở đăng ký. Vui lòng quay lại sau.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {derived.activeUpcomingClasses
                    .filter((c) => c.availableSpots > 0)
                    .slice(0, 4)
                    .map((item) => (
                      <Link
                        key={item.id}
                        to="/bookings"
                        className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 transition-colors hover:border-emerald-300 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                              {item.className}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {item.sportName ?? 'Lớp nhóm'} · {item.coachName ?? 'HLV trung tâm'}
                            </p>
                          </div>
                          <StatusBadge tone="emerald" className="tabular-nums">
                            Còn {item.availableSpots} chỗ
                          </StatusBadge>
                        </div>
                        <p className="mt-3 text-xs font-medium text-slate-600 tabular-nums">
                          {formatDateTime(item.scheduleTime)}
                        </p>
                      </Link>
                    ))}
                </div>
              )
            ) : derived.sportBreakdown.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                Chưa có dữ liệu phân bổ lớp học theo bộ môn.
              </p>
            ) : (
              <div className="space-y-4">
                {derived.sportBreakdown.map((row) => {
                  const fillPct =
                    row.capacity > 0 ? Math.min(100, Math.round((row.enrolled / row.capacity) * 100)) : 0;
                  return (
                    <div key={row.sportName} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="truncate font-semibold text-slate-800">{row.sportName}</span>
                        <span className="shrink-0 text-slate-500 tabular-nums">
                          {row.classes} lớp · {row.enrolled}/{row.capacity} chỗ ({fillPct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${getOccupancyBarColor(fillPct)}`}
                          style={{ width: `${Math.max(4, fillPct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6 xl:col-span-4">
          <section className="surface-card rounded-2xl p-5 sm:p-6">
            {expectedRole === USER_ROLES.MEMBER ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Thẻ hội viên của bạn
                  </h2>
                  {user?.memberCode ? (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {user.memberCode}
                    </span>
                  ) : null}
                </div>

                {loading ? (
                  <div className="mt-4 space-y-2.5" aria-hidden="true">
                    <div className="h-5 w-36 animate-pulse rounded bg-slate-200/80" />
                    <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
                    <div className="h-2.5 w-full animate-pulse rounded-full bg-slate-100" />
                  </div>
                ) : derived.activeSubscription ? (
                  <div className="mt-4 space-y-4">
                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4">
                      <p className="text-xs font-medium text-emerald-700">Gói đang kích hoạt</p>
                      <p className="mt-1 font-display text-lg font-bold text-slate-900">
                        {derived.activeSubscription.packageName ?? 'Gói thành viên SmartGym'}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 tabular-nums">
                        Hiệu lực đến {formatDate(derived.activeSubscription.endDate)}
                      </p>
                      <div className="mt-3 space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-600">Thời hạn còn lại</span>
                          <span className="font-semibold text-emerald-700 tabular-nums">
                            {derived.remainingDays ?? 0} ngày
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${Math.max(6, derived.subscriptionProgress)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    <Link
                      to="/memberships"
                      className="flex min-h-10 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                    >
                      Quản lý & gia hạn gói tập
                    </Link>
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
                    <p className="text-sm font-semibold text-slate-900">Chưa có gói tập hiệu lực</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Chọn gói tập phù hợp để sử dụng đầy đủ tiện ích và đặt lịch lớp nhóm.
                    </p>
                    <Link
                      to="/memberships"
                      className="mt-3 inline-flex min-h-9 items-center rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                    >
                      Xem bảng giá gói tập
                    </Link>
                  </div>
                )}
              </>
            ) : expectedRole === USER_ROLES.CENTER_MANAGER ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Đề xuất mở lớp chờ duyệt
                  </h2>
                  <StatusBadge tone="amber" className="tabular-nums">
                    {derived.pendingManagerProposals.length}
                  </StatusBadge>
                </div>

                {loading ? (
                  <div className="mt-4 space-y-2.5" aria-hidden="true">
                    <div className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
                    <div className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
                  </div>
                ) : derived.pendingManagerProposals.length === 0 ? (
                  <div className="mt-4 rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-4">
                    <p className="text-sm font-semibold text-emerald-900">
                      Không có đề xuất tồn đọng
                    </p>
                    <p className="mt-1 text-xs text-emerald-800/80">
                      Tất cả đề xuất mở lớp từ huấn luyện viên đều đã được xử lý.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {derived.pendingManagerProposals.slice(0, 3).map((proposal) => (
                      <div
                        key={proposal.id}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3"
                      >
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {proposal.className}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {proposal.coachName ?? 'HLV'} · {formatDateTime(proposal.scheduleTime)}
                        </p>
                      </div>
                    ))}
                    <Link
                      to="/scheduling"
                      className="mt-2 flex min-h-10 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                    >
                      Mở danh sách phê duyệt
                    </Link>
                  </div>
                )}

                {snapshot?.users ? (
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <p className="text-xs font-semibold text-slate-500">Cơ cấu nhân sự & hội viên</p>
                    <dl className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-slate-50 px-2 py-2.5">
                        <dt className="text-xs text-slate-500">Hội viên</dt>
                        <dd className="mt-0.5 font-display text-base font-bold text-slate-900 tabular-nums">
                          {derived.memberCount}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-2 py-2.5">
                        <dt className="text-xs text-slate-500">HLV</dt>
                        <dd className="mt-0.5 font-display text-base font-bold text-slate-900 tabular-nums">
                          {derived.coachCount}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-2 py-2.5">
                        <dt className="text-xs text-slate-500">Lễ tân</dt>
                        <dd className="mt-0.5 font-display text-base font-bold text-slate-900 tabular-nums">
                          {derived.receptionistCount}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ) : null}
              </>
            ) : expectedRole === USER_ROLES.COACH ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Đề xuất mở lớp gần đây
                  </h2>
                  <Link
                    to="/scheduling"
                    className="rounded px-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    Quản lý
                  </Link>
                </div>
                {loading ? (
                  <div className="mt-4 space-y-2.5" aria-hidden="true">
                    <div className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
                    <div className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
                  </div>
                ) : derived.myProposals.length === 0 ? (
                  <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                    Bạn chưa gửi đề xuất mở lớp nào. Hãy tạo đề xuất mới trong mục Lịch lớp & Đề xuất.
                  </p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {derived.myProposals.slice(0, 4).map((proposal) => {
                      const badge = getProposalBadge(proposal.approvalStatus);
                      return (
                        <div
                          key={proposal.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {proposal.className}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {formatDateTime(proposal.scheduleTime)}
                            </p>
                          </div>
                          <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Bảng giá gói tập tại quầy
                  </h2>
                  <Link
                    to="/front-desk"
                    className="rounded px-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    Đăng ký ngay
                  </Link>
                </div>
                {loading ? (
                  <div className="mt-4 space-y-2.5" aria-hidden="true">
                    <div className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
                    <div className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
                  </div>
                ) : derived.activePackages.length === 0 ? (
                  <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                    Chưa có gói tập đang mở bán.
                  </p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {derived.activePackages.slice(0, 4).map((pkg) => (
                      <div
                        key={pkg.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">{pkg.name}</p>
                          <p className="truncate text-xs text-slate-500">
                            {pkg.tagline ?? 'Gói hội viên trung tâm'}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-bold text-emerald-700 tabular-nums">
                          {pkg.monthlyPrice
                            ? `${formatVnd(pkg.monthlyPrice)}/th`
                            : formatVnd(pkg.yearlyPrice)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>

          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-slate-900">Truy cập nhanh</h2>
            <div className="mt-3 space-y-2">
              {config.shortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to + item.label}
                    to={item.to}
                    className="group flex items-center gap-3 rounded-xl border border-transparent p-2.5 transition-colors hover:border-slate-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{item.label}</p>
                      <p className="truncate text-xs text-slate-500">{item.desc}</p>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
