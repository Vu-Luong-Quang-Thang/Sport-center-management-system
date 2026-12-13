import { useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Clock,
  Dumbbell,
  KeyRound,
  LogOut,
  Menu,
  Search,
  X,
} from 'lucide-react';
import { ThemeModeToggle } from '@/components/ui';
import { SECTION_LABELS, getNavigationItems, type NavigationItem } from '@/config/navigation';
import { useAuth } from '@/features/auth/context/AuthContext';
import { ROLE_LABELS, USER_ROLES } from '@/lib/roles';

const SECTION_ORDER: NavigationItem['section'][] = [
  'overview',
  'flow1',
  'flow2',
  'flow3',
  'account',
];

function getInitials(name: string | null | undefined): string {
  if (!name) return 'SG';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function AppLayout() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');

  const visibleItems = getNavigationItems(role).filter(
    (item) => role !== null && item.roles.includes(role),
  );

  const currentNav = visibleItems.find((item) =>
    item.exact ? location.pathname === item.to : location.pathname.startsWith(item.to),
  );

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleQuickSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const query = quickSearch.trim();
    if (!query) return;
    const targetPath = role === USER_ROLES.COACH ? '/bookings' : '/memberships';
    navigate(`${targetPath}?q=${encodeURIComponent(query)}`);
    setQuickSearch('');
  };

  const roleBadge = role ? ROLE_LABELS[role] : user?.role ?? 'Người dùng';
  const initials = getInitials(user?.fullName);

  // =========================================================================
  // MEMBER PORTAL — Gymaxx Editorial Athletic (#0A0806 topbar + #EBE8E0 bone)
  // =========================================================================
  if (role === USER_ROLES.MEMBER) {
    const MEMBER_NAV_LABELS: Record<string, string> = {
      dashboard: 'Tổng quan',
      memberships: 'Gói tập',
      catalog: 'Bộ môn',
      enrollment: 'Lịch & Đặt lớp',
      payments: 'Thanh toán',
    };
    const primaryMemberLinks = visibleItems.filter((item) => item.id !== 'change-password');

    return (
      <div
        data-portal="member"
        className="flex min-h-screen flex-col bg-[#EBE8E0] text-[#0A0806]"
      >
        <header className="sticky top-0 z-40 border-b border-white/15 bg-[#0A0806] text-white">
          <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex shrink-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-white/20 text-white transition-colors hover:border-[#D6FF68] hover:text-[#D6FF68] lg:hidden"
                aria-label="Mở menu hội viên"
              >
                <Menu className="h-5 w-5" />
              </button>

              <Link to="/" className="flex shrink-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] bg-[#D6FF68] text-[#0A0806]">
                  <Dumbbell className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="leading-none">
                  <p className="font-display text-lg font-extrabold tracking-wider whitespace-nowrap text-white uppercase">
                    SMARTGYM
                  </p>
                  <p className="mt-0.5 text-[10px] font-bold tracking-[0.16em] whitespace-nowrap text-[#D6FF68] uppercase">
                    Cổng Hội Viên
                  </p>
                </div>
              </Link>
            </div>

            <nav
              className="hidden h-full shrink-0 items-center gap-5 lg:flex xl:gap-7"
              aria-label="Điều hướng hội viên"
            >
              {primaryMemberLinks.map((item) => (
                <NavLink
                  key={item.id}
                  to={item.to}
                  end={item.exact}
                  className={({ isActive }) =>
                    `relative flex h-full items-center px-1 text-xs font-bold tracking-[0.08em] whitespace-nowrap uppercase transition-colors ${
                      isActive
                        ? 'text-[#D6FF68] after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-[#D6FF68]'
                        : 'text-white/75 hover:text-white'
                    }`
                  }
                >
                  {MEMBER_NAV_LABELS[item.id] ?? item.label}
                </NavLink>
              ))}
            </nav>

            <div className="flex shrink-0 items-center gap-2.5">
              <Link
                to="/change-password"
                title="Thông tin tài khoản & Đổi mật khẩu"
                className="inline-flex items-center gap-2.5 rounded-[2px] border border-white/20 bg-white/5 px-3 py-1.5 transition-colors hover:border-[#D6FF68]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-[2px] bg-[#D6FF68] text-[11px] font-extrabold text-[#0A0806]">
                  {initials}
                </span>
                <span className="hidden text-left leading-tight sm:block">
                  <span className="block max-w-[130px] truncate text-xs font-bold text-white">
                    {user?.fullName ?? 'Hội viên'}
                  </span>
                  <span className="block font-mono text-[10px] text-[#D6FF68]">
                    {user?.memberCode ?? 'MEMBER'}
                  </span>
                </span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Đăng xuất"
                title="Đăng xuất"
                className="inline-flex h-10 items-center gap-1.5 rounded-[2px] border border-white/20 px-3 text-xs font-bold tracking-wider text-white/80 uppercase transition-colors hover:border-rose-400/70 hover:bg-rose-500/20 hover:text-white"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden xl:inline">Thoát</span>
              </button>
            </div>
          </div>
        </header>

        {mobileOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="flex w-72 max-w-[84vw] flex-col border-r border-white/15 bg-[#0A0806] text-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-[2px] bg-[#D6FF68] text-[#0A0806]">
                    <Dumbbell className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className="font-display text-lg font-extrabold tracking-wider uppercase">
                    SMARTGYM
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Đóng menu"
                  className="p-1.5 text-white/70 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Menu di động">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.id}
                      to={item.to}
                      end={item.exact}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-[2px] px-3.5 py-2.5 text-xs font-bold tracking-wider uppercase transition-colors ${
                          isActive
                            ? 'bg-[#D6FF68] text-[#0A0806]'
                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>

              <div className="border-t border-white/15 p-4">
                <p className="truncate text-sm font-bold text-white">{user?.fullName}</p>
                <p className="truncate text-xs text-white/60">{user?.email}</p>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-[2px] border border-white/25 py-2 text-xs font-bold tracking-wider text-white uppercase hover:border-rose-400 hover:bg-rose-500/20"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Đăng xuất
                </button>
              </div>
            </div>
            <button
              type="button"
              aria-label="Đóng nền"
              onClick={() => setMobileOpen(false)}
              className="flex-1 bg-black/65"
            />
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>

        <footer className="mt-auto border-t border-white/10 bg-[#0A0806] text-white/75">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-6 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="flex items-center gap-2 font-display text-sm font-extrabold tracking-wider text-white uppercase">
                <span className="inline-block h-2.5 w-2.5 bg-[#D6FF68]" aria-hidden="true" />
                SMARTGYM SCMS
              </span>
              <span className="flex items-center gap-1.5 text-white/60">
                <Clock className="h-3.5 w-3.5 text-[#D6FF68]" aria-hidden="true" />
                05:30 – 22:00 · Thứ 2 – Chủ nhật
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tracking-wider uppercase">
              <Link to="/bookings" className="text-white/70 transition-colors hover:text-[#D6FF68]">
                Đặt lớp
              </Link>
              <Link
                to="/memberships"
                className="text-white/70 transition-colors hover:text-[#D6FF68]"
              >
                Gói tập
              </Link>
              <Link to="/payments" className="text-white/70 transition-colors hover:text-[#D6FF68]">
                Hóa đơn
              </Link>
              <Link to="/catalog" className="text-white/70 transition-colors hover:text-[#D6FF68]">
                Bộ môn & Cơ sở
              </Link>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // INTERNAL PORTAL — Figma SmartGym TailAdmin (Adaptive Light / Dark)
  // =========================================================================
  const groupedSections = SECTION_ORDER.map((section) => ({
    section,
    label: SECTION_LABELS[section],
    items: visibleItems.filter((item) => item.section === section),
  })).filter((group) => group.items.length > 0);

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text)]">
      <div className="flex h-[72px] items-center justify-between border-b border-[var(--scms-border)] px-5">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#a3e635] text-[#090b10] shadow-xs">
            <Dumbbell className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-sm font-extrabold tracking-wider text-[var(--scms-text)]">
              SMARTGYM
            </p>
            <p className="truncate text-[10px] font-bold tracking-widest text-[var(--scms-accent-text)] uppercase">
              QUẢN TRỊ SMARTGYM
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-[var(--scms-text-muted)] transition-colors hover:bg-[var(--scms-surface-alt)] hover:text-[var(--scms-text)] lg:hidden"
          aria-label="Đóng thanh điều hướng"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5" aria-label="Điều hướng quản trị">
        {groupedSections.map((group) => (
          <div key={group.section} className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-bold tracking-widest text-[var(--scms-text-muted)] uppercase">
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
                    `group relative flex items-center gap-3 rounded-[10px] px-3.5 py-2.5 text-sm transition-all duration-150 ${
                      isActive
                        ? 'bg-[var(--scms-accent-bg)] font-bold text-[var(--scms-accent-text)]'
                        : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface-alt)] hover:text-[var(--scms-text)]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive ? (
                        <span
                          aria-hidden="true"
                          className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-[var(--scms-accent-hover)]"
                        />
                      ) : null}
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive
                            ? 'text-[var(--scms-accent-text)]'
                            : 'text-[var(--scms-text-muted)] group-hover:text-[var(--scms-text)]'
                        }`}
                        aria-hidden="true"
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

      <div className="border-t border-[var(--scms-border)] p-4">
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-xs font-extrabold text-[var(--scms-accent-text)]">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-[var(--scms-text)]">{user?.fullName}</p>
            <p className="truncate text-[11px] font-semibold text-[var(--scms-accent-text)]">
              {roleBadge}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-[var(--scms-border)] bg-[var(--scms-surface)] px-3 py-2 text-xs font-semibold text-[var(--scms-text-secondary)] transition-colors hover:border-[var(--scms-danger-border)] hover:bg-[var(--scms-danger-bg)] hover:text-[var(--scms-danger-text)]"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  const currentSectionLabel = currentNav ? SECTION_LABELS[currentNav.section] : 'SmartGym SCMS';
  const currentItemLabel = currentNav ? currentNav.label : 'Tổng quan';
  const showBreadcrumbParent = currentSectionLabel !== currentItemLabel;

  return (
    <div className="flex min-h-screen bg-[var(--scms-bg)] text-[var(--scms-text)]">
      <aside className="sticky top-0 hidden h-screen w-[268px] shrink-0 lg:block">
        {sidebarContent}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[268px] max-w-[84vw] shrink-0 shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Đóng nền"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-[var(--scms-backdrop)] backdrop-blur-xs"
          />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-[var(--scms-border)] bg-[var(--scms-surface)]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)] transition-colors hover:text-[var(--scms-text)] lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden min-w-0 items-center gap-1.5 text-xs sm:flex">
              {showBreadcrumbParent ? (
                <>
                  <span className="truncate font-medium text-[var(--scms-text-muted)]">
                    {currentSectionLabel}
                  </span>
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-[var(--scms-text-muted)]"
                    aria-hidden="true"
                  />
                </>
              ) : null}
              <span className="truncate font-bold text-[var(--scms-text)]">
                {currentItemLabel}
              </span>
            </div>

            <form
              onSubmit={handleQuickSearchSubmit}
              className="relative ml-2 hidden max-w-md flex-1 xl:block"
            >
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--scms-text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                aria-label="Tìm kiếm nhanh"
                placeholder="Tìm hội viên (Mã MB/MEM, SĐT), lớp học, hóa đơn..."
                className="h-10 w-full rounded-full border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] pr-4 pl-10 text-xs text-[var(--scms-text)] placeholder:text-[var(--scms-text-muted)] transition-colors focus:border-[var(--scms-accent-hover)] focus:bg-[var(--scms-surface)] focus:outline-none"
              />
            </form>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <ThemeModeToggle />

            <Link
              to="/change-password"
              title="Tài khoản & Đổi mật khẩu"
              className="flex items-center gap-2.5 rounded-xl border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] py-1.5 pr-3 pl-1.5 transition-colors hover:border-[var(--scms-accent-border)]"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#a3e635] text-xs font-extrabold text-[#090b10]">
                {initials}
              </div>
              <div className="hidden text-left leading-tight md:block">
                <p className="max-w-[140px] truncate text-xs font-bold text-[var(--scms-text)]">
                  {user?.fullName ?? 'Nhân sự'}
                </p>
                <p className="truncate text-[11px] font-semibold text-[var(--scms-accent-text)]">
                  {roleBadge}
                </p>
              </div>
            </Link>

            <Link
              to="/change-password"
              aria-label="Đổi mật khẩu"
              title="Đổi mật khẩu"
              className="hidden h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text-muted)] transition-colors hover:border-[var(--scms-border-strong)] hover:text-[var(--scms-text)] sm:inline-flex md:hidden"
            >
              <KeyRound className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Đăng xuất"
              title="Đăng xuất"
              className="hidden h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text-muted)] transition-colors hover:border-[var(--scms-danger-border)] hover:bg-[var(--scms-danger-bg)] hover:text-[var(--scms-danger-text)] sm:inline-flex"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
