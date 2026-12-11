import { Link } from 'react-router-dom';
import { Clock, MapPin, Phone } from 'lucide-react';

interface SiteFooterProps {
  sportNames?: string[];
  primaryHotline?: string | null;
  primaryAddress?: string | null;
}

const DEFAULT_SPORTS = [
  'Gym & Fitness',
  'Yoga & Pilates',
  'Badminton & Sân trong nhà',
  'Swimming & Aqua',
];

export function SiteFooter({
  sportNames,
  primaryHotline,
  primaryAddress,
}: SiteFooterProps) {
  const displayedSports =
    sportNames && sportNames.length > 0 ? sportNames.slice(0, 5) : DEFAULT_SPORTS;
  const hotline = primaryHotline?.trim() || '028-3822-1001';
  const address = primaryAddress?.trim() || 'Hệ thống cơ sở SmartGym tại TP. Hồ Chí Minh';

  return (
    <footer className="border-t border-slate-800 bg-slate-900 text-slate-400">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand + Hotline */}
          <div className="space-y-5 lg:col-span-4">
            <Link
              to="/"
              className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20">
                <span className="font-display text-base font-extrabold tracking-tight">SG</span>
              </div>
              <div className="leading-none">
                <p className="font-display text-lg font-extrabold tracking-wider text-white">
                  SMARTGYM
                </p>
                <p className="mt-1 text-[10px] font-bold tracking-widest text-emerald-400 uppercase">
                  Sports Center
                </p>
              </div>
            </Link>

            <p className="max-w-sm text-sm leading-relaxed text-slate-400">
              Hệ thống trung tâm thể thao đa bộ môn hiện đại: quản lý gói hội viên minh bạch, đặt
              lịch lớp nhóm trực tuyến và kết nối huấn luyện viên chuyên nghiệp.
            </p>

            <div className="inline-flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                <Phone className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  Hotline hỗ trợ
                </p>
                <p className="font-display text-sm font-bold text-white tabular-nums">{hotline}</p>
              </div>
            </div>
          </div>

          {/* Sports */}
          <div className="space-y-3.5 lg:col-span-3">
            <p className="font-display text-xs font-bold tracking-widest text-white uppercase">
              Bộ môn nổi bật
            </p>
            <ul className="space-y-2.5 text-sm">
              {displayedSports.map((name) => (
                <li key={name}>
                  <a
                    href="#sports"
                    className="transition-colors hover:text-emerald-400 focus-visible:text-emerald-400 focus-visible:outline-none"
                  >
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Explore */}
          <div className="space-y-3.5 lg:col-span-2">
            <p className="font-display text-xs font-bold tracking-widest text-white uppercase">
              Khám phá
            </p>
            <ul className="space-y-2.5 text-sm">
              {[
                { href: '#about', label: 'Giới thiệu' },
                { href: '#sports', label: 'Danh mục bộ môn' },
                { href: '#packages', label: 'Bảng giá hội viên' },
                { href: '#facilities', label: 'Hệ thống cơ sở' },
                { href: '#faq', label: 'Câu hỏi thường gặp' },
              ].map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="transition-colors hover:text-emerald-400 focus-visible:text-emerald-400 focus-visible:outline-none"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Account & Hours */}
          <div className="space-y-3.5 lg:col-span-3">
            <p className="font-display text-xs font-bold tracking-widest text-white uppercase">
              Tài khoản & Hoạt động
            </p>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  to="/login"
                  className="transition-colors hover:text-emerald-400 focus-visible:text-emerald-400 focus-visible:outline-none"
                >
                  Đăng nhập hệ thống
                </Link>
              </li>
              <li>
                <Link
                  to="/register"
                  className="transition-colors hover:text-emerald-400 focus-visible:text-emerald-400 focus-visible:outline-none"
                >
                  Đăng ký tài khoản hội viên
                </Link>
              </li>
              <li>
                <Link
                  to="/verify-email"
                  className="transition-colors hover:text-emerald-400 focus-visible:text-emerald-400 focus-visible:outline-none"
                >
                  Xác thực địa chỉ email
                </Link>
              </li>
            </ul>

            <div className="space-y-2 border-t border-slate-800 pt-3 text-xs text-slate-400">
              <p className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>Mở cửa: 05:30 – 22:00 (Thứ 2 – Chủ nhật)</span>
              </p>
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>{address}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-slate-800/90 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} SmartGym. Nền tảng vận hành trung tâm thể thao.</p>
          <div className="flex items-center gap-4">
            <Link to="/forgot-password" className="transition-colors hover:text-slate-300">
              Khôi phục mật khẩu
            </Link>
            <span aria-hidden="true">·</span>
            <a href="#top" className="transition-colors hover:text-slate-300">
              Lên đầu trang
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
