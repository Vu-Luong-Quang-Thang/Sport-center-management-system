import { useState, type ComponentType } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  CreditCard,
  Dumbbell,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import {
  ALL_ROLES,
  FRONT_DESK_ROLES,
  ROLE_LABELS,
  USER_ROLES,
  getRoleHomePath,
  type UserRole,
} from '@/lib/roles';

interface NavItem {
  label: string;
  to: string;
  icon: ComponentType<{ className?: string }>;
  roles: readonly UserRole[];
}

export function AppLayout() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const homePath = getRoleHomePath(role);

  const navItems: NavItem[] = [
    {
      label: 'Tổng quan',
      to: homePath,
      icon: LayoutDashboard,
      roles: ALL_ROLES,
    },
    {
      label: 'Hồ sơ & Gói tập',
      to: '/memberships',
      icon: CreditCard,
      roles: ALL_ROLES,
    },
    {
      label: 'Quầy lễ tân',
      to: '/front-desk',
      icon: UserCheck,
      roles: FRONT_DESK_ROLES,
    },
    {
      label: 'Quản lý tài khoản',
      to: '/users',
      icon: Users,
      roles: [USER_ROLES.CENTER_MANAGER],
    },
    {
      label: 'Bộ môn & Cơ sở',
      to: '/catalog',
      icon: Building2,
      roles: [USER_ROLES.CENTER_MANAGER, USER_ROLES.RECEPTIONIST, USER_ROLES.COACH],
    },
    {
      label: 'Lịch lớp & Đề xuất',
      to: '/scheduling',
      icon: CalendarDays,
      roles: [USER_ROLES.CENTER_MANAGER, USER_ROLES.RECEPTIONIST, USER_ROLES.COACH],
    },
    {
      label: 'Đặt lớp & Lịch học',
      to: '/bookings',
      icon: ShieldCheck,
      roles: ALL_ROLES,
    },
    {
      label: 'Đổi mật khẩu',
      to: '/change-password',
      icon: KeyRound,
      roles: ALL_ROLES,
    },
  ];

  const visibleItems = navItems.filter((item) => role !== null && item.roles.includes(role));

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const roleBadge = role ? ROLE_LABELS[role] : user?.role ?? 'Người dùng';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500 text-slate-950 shadow-md shadow-teal-500/20">
            <Dumbbell className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">SmartGym SCMS</p>
            <p className="text-[11px] font-medium text-teal-400">{roleBadge}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Đóng menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === homePath}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-500/15 text-teal-300 ring-1 ring-teal-500/30'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 rounded-xl bg-slate-800/70 px-3.5 py-2.5">
          <p className="truncate text-sm font-semibold text-white">{user?.fullName}</p>
          <p className="truncate text-xs text-slate-400">{user?.email}</p>
          {user?.memberCode ? (
            <p className="mt-1 font-mono text-[11px] text-teal-300">{user.memberCode}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
        >
          <LogOut className="h-4 w-4" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-68 max-w-[80vw] shrink-0 shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Đóng nền"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-slate-950/50 backdrop-blur-[1px]"
          />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Xin chào, {user?.fullName ?? 'Thành viên'}
              </p>
              <p className="text-xs text-slate-500">
                Vai trò hiện tại: <span className="font-medium text-teal-700">{roleBadge}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 sm:inline-flex">
              Flow 1–4 · SCMS
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
