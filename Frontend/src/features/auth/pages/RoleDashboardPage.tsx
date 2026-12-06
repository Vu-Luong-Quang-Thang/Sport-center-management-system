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
  UserCheck,
  Users,
} from 'lucide-react';
import { getApiBaseUrl } from '@/lib/env';
import { ROLE_LABELS, USER_ROLES, type UserRole } from '@/lib/roles';
import { authApi } from '../api/authApi';
import { useAuth } from '../context/AuthContext';

interface RoleDashboardPageProps {
  expectedRole: UserRole;
}

const ROLE_SUMMARIES: Record<
  UserRole,
  {
    headline: string;
    subtitle: string;
    shortcuts: Array<{ label: string; desc: string; to: string; icon: typeof Users }>;
  }
> = {
  [USER_ROLES.CENTER_MANAGER]: {
    headline: 'Bảng điều khiển Quản lý trung tâm',
    subtitle: 'Giám sát nhân sự, gói tập, bộ môn, cơ sở, lịch lớp và phân quyền toàn hệ thống.',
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

  const content = ROLE_SUMMARIES[expectedRole];

  useEffect(() => {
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
  }, []);

  const handleRefreshProfile = async () => {
    setRefreshing(true);
    await refreshUser();
    setRefreshing(false);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
              {ROLE_LABELS[expectedRole]}
            </span>
            <h1 className="pt-1 text-2xl font-bold tracking-tight text-slate-900">{content.headline}</h1>
            <p className="max-w-2xl text-sm text-slate-600">{content.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={handleRefreshProfile}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Đồng bộ /api/auth/me
          </button>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-medium text-slate-500">Tài khoản đăng nhập</p>
            <p className="mt-1 truncate text-sm font-semibold text-slate-900">{user?.fullName}</p>
            <p className="truncate text-xs text-slate-600">{user?.email}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-medium text-slate-500">Mã định danh & Phiên JWT</p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
              {user?.memberCode ?? ROLE_LABELS[expectedRole]}
            </p>
            <p className="text-xs text-slate-600">
              Hết hạn:{' '}
              {expiresAtUtc ? new Date(expiresAtUtc).toLocaleString('vi-VN') : 'Đang hoạt động'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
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
              <span className="text-sm font-semibold text-slate-900">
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
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {content.shortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to + item.label}
              to={item.to}
              className="group flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-teal-400 hover:shadow-sm"
            >
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 transition-colors group-hover:bg-teal-600 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">{item.label}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-600" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
