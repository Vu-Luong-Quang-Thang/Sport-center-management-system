import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarDays,
  CreditCard,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { authApi, useAuth } from '@/features/auth';
import { getApiBaseUrl } from '@/lib/env';
import { ROLE_LABELS, USER_ROLES, type UserRole } from '@/lib/roles';
import { CoachDashboardView } from '../components/CoachDashboardView';
import { ManagerDashboardView } from '../components/ManagerDashboardView';

interface RoleDashboardPageProps {
  expectedRole: UserRole;
}

const ROLE_SUMMARIES: Record<
  UserRole,
  {
    headline: string;
    subtitle: string;
    primaryCta: { label: string; to: string };
    shortcuts: Array<{ label: string; desc: string; to: string; icon: typeof Users }>;
  }
> = {
  [USER_ROLES.CENTER_MANAGER]: {
    headline: 'Bảng điều khiển Quản lý trung tâm',
    subtitle: 'Giám sát nhân sự, gói tập, bộ môn, cơ sở, lịch lớp và phân quyền toàn hệ thống.',
    primaryCta: { label: 'Quản lý Bộ môn & Cơ sở', to: '/catalog' },
    shortcuts: [
      { label: 'Quản lý tài khoản', desc: 'Tạo nhân sự, quản lý hồ sơ và trạng thái hoạt động.', to: '/users', icon: Users },
      { label: 'Bộ môn & Cơ sở', desc: 'Cấu hình bộ môn, cơ sở, chuyên môn HLV và bảng giá.', to: '/catalog', icon: Building2 },
      { label: 'Lịch lớp & Phê duyệt', desc: 'Tạo lớp định kỳ và duyệt đề xuất lịch từ HLV.', to: '/scheduling', icon: CalendarDays },
      { label: 'Gói tập & Hội viên', desc: 'Quản lý danh mục gói tập và vòng đời gói đăng ký.', to: '/memberships', icon: CreditCard },
    ],
  },
  [USER_ROLES.RECEPTIONIST]: {
    headline: 'Không gian làm việc Lễ tân',
    subtitle: 'Hỗ trợ đăng ký hội viên tại quầy, quản lý gói tập và theo dõi lịch lớp trong ngày.',
    primaryCta: { label: 'Đăng ký khách tại quầy', to: '/front-desk' },
    shortcuts: [
      { label: 'Đăng ký tại quầy', desc: 'Tạo tài khoản và đăng ký gói tập nhanh cho khách đến quầy.', to: '/front-desk', icon: UserCheck },
      { label: 'Hồ sơ & Gói tập', desc: 'Tra cứu gói tập, gia hạn hoặc hỗ trợ hủy gói hội viên.', to: '/memberships', icon: CreditCard },
      { label: 'Đặt lớp & Lịch học', desc: 'Xem lịch lớp hoạt động và danh sách sĩ số.', to: '/bookings', icon: ShieldCheck },
      { label: 'Đổi mật khẩu', desc: 'Cập nhật mật khẩu bảo mật tài khoản nhân sự.', to: '/change-password', icon: KeyRound },
    ],
  },
  [USER_ROLES.COACH]: {
    headline: 'Không gian Huấn luyện viên',
    subtitle: 'Theo dõi lịch giảng dạy, đề xuất mở lớp mới và xem danh sách học viên đăng ký.',
    primaryCta: { label: 'Xem lịch dạy & đề xuất', to: '/scheduling' },
    shortcuts: [
      { label: 'Lịch lớp & Đề xuất', desc: 'Gửi đề xuất mở lớp nhóm và theo dõi trạng thái phê duyệt.', to: '/scheduling', icon: CalendarDays },
      { label: 'Lịch dạy & Học viên', desc: 'Xem lịch giảng dạy theo tuần và sĩ số lớp đã xác nhận.', to: '/bookings', icon: ShieldCheck },
      { label: 'Bộ môn & Cơ sở', desc: 'Xem các bộ môn phụ trách và thông tin cơ sở tập luyện.', to: '/catalog', icon: Building2 },
      { label: 'Đổi mật khẩu', desc: 'Cập nhật mật khẩu tài khoản huấn luyện viên.', to: '/change-password', icon: KeyRound },
    ],
  },
  [USER_ROLES.MEMBER]: {
    headline: 'Trang chủ Hội viên',
    subtitle: 'Quản lý hồ sơ cá nhân, theo dõi gói tập đang hiệu lực và đặt lịch các lớp nhóm.',
    primaryCta: { label: 'Khám phá & Đặt lớp', to: '/bookings' },
    shortcuts: [
      { label: 'Hồ sơ & Gói tập', desc: 'Xem gói tập hiện tại, mua mới hoặc gia hạn gói thành viên.', to: '/memberships', icon: CreditCard },
      { label: 'Đặt lớp & Lịch học', desc: 'Đặt chỗ lớp nhóm, tham gia danh sách chờ và xem lịch cá nhân.', to: '/bookings', icon: ShieldCheck },
      { label: 'Đổi mật khẩu', desc: 'Thay đổi mật khẩu đăng nhập bất cứ lúc nào.', to: '/change-password', icon: KeyRound },
    ],
  },
};

export function RoleDashboardPage({ expectedRole }: RoleDashboardPageProps) {
  const { user, expiresAtUtc, refreshUser } = useAuth();
  const [apiOnline, setApiOnline] = useState<'checking' | 'online' | 'offline'>('checking');
  const [refreshing, setRefreshing] = useState(false);

  const isCustomView =
    expectedRole === USER_ROLES.COACH || expectedRole === USER_ROLES.CENTER_MANAGER;

  useEffect(() => {
    if (isCustomView) {
      return;
    }
    let active = true;
    authApi
      .checkHealth()
      .then(() => {
        if (active) setApiOnline('online');
      })
      .catch(() => {
        if (active) setApiOnline('offline');
      });
    return () => {
      active = false;
    };
  }, [isCustomView]);

  if (expectedRole === USER_ROLES.COACH) {
    return <CoachDashboardView />;
  }

  if (expectedRole === USER_ROLES.CENTER_MANAGER) {
    return <ManagerDashboardView />;
  }

  const content = ROLE_SUMMARIES[expectedRole];

  const handleRefreshProfile = async () => {
    setRefreshing(true);
    await refreshUser();
    setRefreshing(false);
  };

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-lg sm:p-8">
        <img
          src="/images/hero-bg.jpg"
          alt="SmartGym Banner"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-900/85 to-slate-900/55" />

        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{ROLE_LABELS[expectedRole]} · SmartGym SCMS</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Xin chào, {user?.fullName ?? 'Thành viên'}
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-300">{content.subtitle}</p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link
              to={content.primaryCta.to}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/25 transition-colors hover:bg-emerald-400"
            >
              {content.primaryCta.label}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={handleRefreshProfile}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Đồng bộ /api/auth/me
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Tài khoản đăng nhập</p>
          <p className="mt-1 truncate text-sm font-bold text-slate-900">{user?.fullName}</p>
          <p className="truncate text-xs text-slate-600">{user?.email}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Mã định danh & Phiên JWT</p>
          <p className="mt-1 font-mono text-sm font-bold text-slate-900">
            {user?.memberCode ?? ROLE_LABELS[expectedRole]}
          </p>
          <p className="text-xs text-slate-600">
            Hết hạn:{' '}
            {expiresAtUtc ? new Date(expiresAtUtc).toLocaleString('vi-VN') : 'Đang hoạt động'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Trạng thái Backend API</p>
          <div className="mt-1 flex items-center gap-2">
            <Activity
              className={`h-4 w-4 ${
                apiOnline === 'online'
                  ? 'text-emerald-600'
                  : apiOnline === 'offline'
                    ? 'text-rose-600'
                    : 'text-amber-500'
              }`}
            />
            <span className="text-sm font-bold text-slate-900">
              {apiOnline === 'online'
                ? 'Đã kết nối'
                : apiOnline === 'offline'
                  ? 'Chưa phản hồi'
                  : 'Đang kiểm tra...'}
            </span>
          </div>
          <p className="truncate font-mono text-[11px] text-slate-500">{getApiBaseUrl()}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {content.shortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to + item.label}
              to={item.to}
              className="group flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
            >
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">{item.label}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
