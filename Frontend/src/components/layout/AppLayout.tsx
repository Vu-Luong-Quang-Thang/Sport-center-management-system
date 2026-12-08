import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { SECTION_LABELS, getNavigationItems, type NavigationItem } from '@/config/navigation';
import { useAuth } from '@/features/auth/context/AuthContext';
import { ROLE_LABELS } from '@/lib/roles';

const SECTION_ORDER: NavigationItem['section'][] = ['overview', 'flow1', 'flow2', 'flow3', 'account'];

export function AppLayout() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems = getNavigationItems(role).filter(
    (item) => role !== null && item.roles.includes(role),
  );

  const groupedSections = SECTION_ORDER.map((section) => ({
    section,
    label: SECTION_LABELS[section],
    items: visibleItems.filter((item) => item.section === section),
  })).filter((group) => group.items.length > 0);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const roleBadge = role ? ROLE_LABELS[role] : user?.role ?? 'Người dùng';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25">
            <span className="text-base font-extrabold tracking-tight">SC</span>
          </div>
          <div>
            <p className="text-sm font-extrabold tracking-wider text-white">SMARTGYM</p>
            <p className="text-[11px] font-semibold text-emerald-400">{roleBadge}</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Đóng menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {groupedSections.map((group) => (
          <div key={group.section} className="space-y-1">
            <p className="px-3.5 text-[10px] font-bold tracking-widest text-slate-500 uppercase">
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
                    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-800/80 p-4">
        <div className="mb-3 rounded-xl bg-slate-900 px-3.5 py-2.5 ring-1 ring-slate-800">
          <p className="truncate text-sm font-semibold text-white">{user?.fullName}</p>
          <p className="truncate text-xs text-slate-400">{user?.email}</p>
          {user?.memberCode ? (
            <p className="mt-1 font-mono text-[11px] text-emerald-300">{user.memberCode}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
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
                Vai trò hiện tại: <span className="font-medium text-emerald-700">{roleBadge}</span>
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
