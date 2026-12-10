import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, Menu, X } from 'lucide-react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useAuth } from '@/features/auth';
import { getRoleHomePath } from '@/lib/roles';

const PUBLIC_NAV_LINKS = [
  { label: 'Bộ môn', href: '#sports' },
  { label: 'Gói hội viên', href: '#packages' },
  { label: 'Cơ sở', href: '#facilities' },
  { label: 'Hỏi đáp', href: '#faq' },
] as const;

export function SiteHeader() {
  const { isAuthenticated, role, user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const dashboardPath = getRoleHomePath(role);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-200 ${
        scrolled
          ? 'border-b border-slate-200/80 bg-white/95 text-slate-900 shadow-xs backdrop-blur-md'
          : 'border-b border-white/10 bg-slate-950/55 text-white backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/30">
            <span className="font-display text-base font-extrabold tracking-tight" translate="no">
              SG
            </span>
          </div>
          <div className="leading-tight">
            <p
              className={`font-display text-base font-extrabold tracking-wide ${
                scrolled ? 'text-slate-900' : 'text-white'
              }`}
              translate="no"
            >
              SMARTGYM
            </p>
            <p
              className={`text-xs font-medium ${
                scrolled ? 'text-emerald-700' : 'text-emerald-300'
              }`}
            >
              Trung tâm Thể thao
            </p>
          </div>
        </Link>

        <nav aria-label="Điều hướng trang chủ" className="hidden items-center gap-7 md:flex">
          {PUBLIC_NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`rounded-md px-1 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                scrolled
                  ? 'text-slate-600 hover:text-emerald-700'
                  : 'text-slate-200 hover:text-white'
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {isAuthenticated ? (
            <Link
              to={dashboardPath}
              className="inline-flex min-h-10 items-center gap-2.5 rounded-xl bg-emerald-600 py-1.5 pr-4 pl-2 text-sm font-semibold text-white shadow-sm shadow-emerald-600/25 transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
            >
              <UserAvatar
                src={user?.avatarUrl}
                name={user?.fullName ?? 'SmartGym'}
                size="sm"
                className="h-7 w-7 text-[11px] ring-1 ring-white/30"
              />
              <span>Vào hệ thống</span>
              <LayoutDashboard className="h-4 w-4 text-emerald-100" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={`inline-flex min-h-10 items-center rounded-xl border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  scrolled
                    ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    : 'border-white/20 bg-white/5 text-white hover:bg-white/15'
                }`}
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                className="inline-flex min-h-10 items-center rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-600/25 transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
              >
                Đăng ký hội viên
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
          className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 md:hidden ${
            scrolled
              ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
          }`}
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileOpen ? (
        <div className="border-t border-slate-200 bg-white px-4 pt-3 pb-5 text-slate-900 shadow-lg md:hidden">
          <nav aria-label="Menu di động" className="flex flex-col gap-1">
            {PUBLIC_NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-emerald-700"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
            {isAuthenticated ? (
              <Link
                to={dashboardPath}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>Mở bảng điều khiển</span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Đăng ký hội viên
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
