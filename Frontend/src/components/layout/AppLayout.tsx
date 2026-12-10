import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Calendar, ChevronRight, ExternalLink, LogOut, Menu, X } from 'lucide-react';
import { toast } from 'sonner';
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

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const visibleItems = useMemo(
    () =>
      getNavigationItems(role).filter(
        (item) => role !== null && item.roles.includes(role),
      ),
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
      ) ?? null
    );
  }, [location.pathname, visibleItems]);

  const todayLabel = useMemo(() => formatTodayLabel(), []);
  const roleBadge = role ? ROLE_LABELS[role] : (user?.role ?? 'Thành viên');

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    toast.success('Đã đăng xuất khỏi SmartGym.');
    navigate('/login', { replace: true });
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800/80 px-5">
        <Link
          to="/"
          className="group flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/30 transition-colors group-hover:bg-emerald-500">
            <span className="font-display text-sm font-extrabold tracking-tight" translate="no">
              SG
            </span>
          </div>
          <div className="min-w-0">
            <p
              className="truncate font-display text-sm font-extrabold tracking-wide text-white"
              translate="no"
            >
              SMARTGYM
            </p>
            <p className="truncate text-xs font-medium text-emerald-400">{roleBadge}</p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 lg:hidden"
          aria-label="Đóng thanh điều hướng"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav
        aria-label="Điều hướng chính"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-5"
      >
        {groupedSections.map((group) => (
          <div key={group.section} className="space-y-1">
            <p className="px-3 pb-1 text-xs font-semibold text-slate-400">{group.label}</p>
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  end={item.exact}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `group relative flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                      isActive
                        ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                        : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive ? (
                        <span
                          aria-hidden="true"
                          className="absolute top-2 bottom-2 left-1 w-1 rounded-full bg-emerald-200"
                        />
                      ) : null}
                      <Icon
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? 'text-white'
                            : 'text-slate-400 group-hover:text-emerald-400'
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

      <div className="shrink-0 border-t border-slate-800/80 p-3.5">
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2.5">
          <UserAvatar
            src={user?.avatarUrl}
            name={user?.fullName ?? 'SmartGym'}
            size="sm"
            className="ring-1 ring-emerald-500/30"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {user?.fullName ?? 'Người dùng'}
            </p>
            <p className="truncate text-xs text-slate-400">
              {user?.memberCode ? user.memberCode : (user?.email ?? roleBadge)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-emerald-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Chuyển đến nội dung chính
      </a>

      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng"
        >
          <div className="w-72 max-w-[82vw] shrink-0 overscroll-contain shadow-2xl">
            {sidebarContent}
          </div>
          <button
            type="button"
            aria-label="Đóng nền tối"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-slate-950/55 backdrop-blur-[1px]"
          />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 lg:hidden"
              aria-label="Mở thanh điều hướng"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <nav aria-label="Vị trí hiện tại" className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden font-medium text-slate-500 sm:inline" translate="no">
                SmartGym
              </span>
              <ChevronRight
                className="hidden h-4 w-4 shrink-0 text-slate-400 sm:inline"
                aria-hidden="true"
              />
              <span className="truncate font-semibold text-slate-900">
                {activeNavItem?.label ?? 'Không gian làm việc'}
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 md:inline-flex">
              <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span className="tabular-nums">{todayLabel}</span>
            </div>

            <span className="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/80 sm:inline-flex">
              {roleBadge}
            </span>

            <Link
              to="/"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <span>Trang chủ</span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
