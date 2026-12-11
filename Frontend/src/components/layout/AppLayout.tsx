import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, ExternalLink, LogOut, Menu, X } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { SECTION_LABELS, getNavigationItems, type NavigationItem } from '@/config/navigation';
import { useAuth } from '@/features/auth/context/AuthContext';
import { formatTodayLabel } from '@/lib/formatters';
import { ROLE_LABELS } from '@/lib/roles';

const SECTION_ORDER: NavigationItem['section'][] = ['overview', 'flow1', 'flow2', 'account'];

export function AppLayout() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems = useMemo(
    () =>
      getNavigationItems(role).filter((item) => role !== null && item.roles.includes(role)),
    [role],
  );

  const groupedSections = useMemo(
    () =>
      SECTION_ORDER.map((section) => ({
        section,
        label: SECTION_LABELS[section],
        items: visibleItems.filter((item) => item.section === section),
      })).filter((group) => group.items.length > 0),
    [visibleItems],
  );

  const activeNavItem = useMemo(() => {
    const pathname = location.pathname;
    return (
      visibleItems.find((item) =>
        item.exact
          ? pathname === item.to
          : pathname === item.to || pathname.startsWith(`${item.to}/`),
      ) ?? visibleItems[0]
    );
  }, [location.pathname, visibleItems]);

  const todayLabel = useMemo(() => formatTodayLabel(), []);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const roleBadge = role ? ROLE_LABELS[role] : user?.role ?? 'Người dùng';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      {/* Brand header — inspired by Sport_Center-main deep slate sidebar */}
      <div className="flex items-center justify-between border-b border-slate-800/90 px-5 py-4">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20">
            <span className="font-display text-base font-extrabold tracking-tight">SG</span>
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold tracking-wider text-white">
              SMARTGYM
            </p>
            <p className="truncate text-[11px] font-semibold text-emerald-400">{roleBadge}</p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 lg:hidden"
          aria-label="Đóng thanh điều hướng"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav
        aria-label="Điều hướng chính"
        className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-5"
      >
        {groupedSections.map((group) => (
          <div key={group.section} className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
              {group.label}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  end={item.exact}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                      isActive
                        ? 'bg-emerald-500/15 font-semibold text-emerald-300'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive ? (
                        <span
                          aria-hidden="true"
                          className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-emerald-400"
                        />
                      ) : null}
                      <Icon
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive
                            ? 'text-emerald-400'
                            : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Account footer */}
      <div className="border-t border-slate-800/90 p-3.5">
        <div className="mb-3 flex items-center gap-3 rounded-xl bg-slate-950/60 px-3 py-2.5 ring-1 ring-slate-800">
          <UserAvatar src={user?.avatarUrl} name={user?.fullName} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {user?.fullName ?? 'Thành viên'}
            </p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
            {user?.memberCode ? (
              <p className="mt-0.5 font-mono text-[11px] font-medium text-emerald-400">
                {user.memberCode}
              </p>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/90 bg-slate-800/60 px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-emerald-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Bỏ qua đến nội dung chính
      </a>

      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-slate-800/80 lg:block">
        {sidebarContent}
      </aside>

      {mobileOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div className="w-72 max-w-[82vw] shrink-0 shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Đóng nền menu"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-slate-950/60 backdrop-blur-[2px]"
          />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200/85 bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 lg:hidden"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate font-display text-sm font-bold text-slate-900 sm:text-base">
                  {activeNavItem?.label ?? 'Tổng quan'}
                </p>
                <StatusBadge tone="emerald" className="hidden sm:inline-flex">
                  {roleBadge}
                </StatusBadge>
              </div>
              <p className="hidden items-center gap-1.5 text-xs text-slate-500 capitalize sm:flex">
                <CalendarDays className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{todayLabel}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <span>Trang chủ</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>

            <div className="hidden items-center gap-2.5 border-l border-slate-200 pl-3 sm:flex">
              <UserAvatar src={user?.avatarUrl} name={user?.fullName} size="sm" />
              <div className="max-w-[140px] text-left">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {user?.fullName ?? 'Thành viên'}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {user?.memberCode ?? roleBadge}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
