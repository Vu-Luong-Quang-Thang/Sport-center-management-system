import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useAuth } from '@/features/auth';
import { getRoleHomePath } from '@/lib/roles';

const NAV_LINKS = [
  { href: '#about', label: 'Giới thiệu' },
  { href: '#sports', label: 'Bộ môn' },
  { href: '#packages', label: 'Gói hội viên' },
  { href: '#facilities', label: 'Cơ sở' },
  { href: '#faq', label: 'Hỏi đáp' },
] as const;

export function SiteHeader() {
  const { isAuthenticated, role, user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardPath = getRoleHomePath(role);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const firstName = user?.fullName?.trim().split(/\s+/).slice(-1)[0] ?? 'Bạn';

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b transition-colors duration-200 ${
        scrolled
          ? 'border-slate-200/90 bg-white/95 text-slate-900 shadow-xs backdrop-blur-md'
          : 'border-white/10 bg-slate-950/35 text-white backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          to="/"
          className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25">
            <span className="font-display text-base font-extrabold tracking-tight">SG</span>
          </div>
          <div className="leading-none">
            <p
              className={`font-display text-base font-extrabold tracking-wider ${
                scrolled ? 'text-slate-900' : 'text-white'
              }`}
            >
              SMARTGYM
            </p>
            <p
              className={`mt-1 text-[10px] font-bold tracking-widest uppercase ${
                scrolled ? 'text-emerald-700' : 'text-emerald-400'
              }`}
            >
              Sports Center
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Điều hướng trang chủ" className="hidden items-center gap-7 lg:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`rounded-md px-1 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                scrolled
                  ? 'text-slate-600 hover:text-emerald-700'
                  : 'text-slate-200 hover:text-emerald-300'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden items-center gap-2.5 sm:flex">
          {isAuthenticated ? (
            <Link
              to={dashboardPath}
              className="inline-flex items-center gap-2.5 rounded-xl bg-emerald-600 py-1.5 pr-4 pl-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
            >
              <UserAvatar src={user?.avatarUrl} name={user?.fullName} size="xs" />
              <span>Vào hệ thống ({firstName})</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={`rounded-xl border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  scrolled
                    ? 'border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                    : 'border-white/25 bg-white/5 text-white hover:bg-white/15'
                }`}
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-md shadow-emerald-500/20 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2"
              >
                Đăng ký ngay
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="public-mobile-nav"
          aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
          className={`rounded-xl border p-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 lg:hidden ${
            scrolled
              ? 'border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'border-white/20 text-white hover:bg-white/10'
          }`}
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileOpen ? (
        <div
          id="public-mobile-nav"
          className="border-t border-slate-200 bg-white px-4 py-5 text-slate-900 shadow-xl lg:hidden"
        >
          <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-700"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
            {isAuthenticated ? (
              <Link
                to={dashboardPath}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Vào bảng điều khiển ({firstName})
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-emerald-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-emerald-700"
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
