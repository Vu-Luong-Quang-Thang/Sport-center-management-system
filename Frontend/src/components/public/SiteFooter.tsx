import { Link } from 'react-router-dom';
import { Clock, Dumbbell, MapPin, Phone } from 'lucide-react';

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-4 md:col-span-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/25">
                <span className="font-display text-base font-extrabold" translate="no">
                  SG
                </span>
              </div>
              <div>
                <p
                  className="font-display text-base font-extrabold tracking-wide text-white"
                  translate="no"
                >
                  SMARTGYM
                </p>
                <p className="text-xs text-emerald-400">Hệ sinh thái thể thao đa bộ môn</p>
              </div>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-slate-400">
              Không gian luyện tập hiện đại kết hợp quản lý hội viên, đặt lịch lớp nhóm và thanh
              toán minh bạch trên cùng một nền tảng.
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Clock className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>Mở cửa hàng ngày: 06:00 – 22:00</span>
            </div>
          </div>

          <div className="space-y-3 md:col-span-3">
            <h3 className="font-display text-sm font-bold text-white">Khám phá</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <a href="#sports" className="transition-colors hover:text-emerald-400">
                  Các bộ môn nổi bật
                </a>
              </li>
              <li>
                <a href="#packages" className="transition-colors hover:text-emerald-400">
                  Bảng giá gói hội viên
                </a>
              </li>
              <li>
                <a href="#facilities" className="transition-colors hover:text-emerald-400">
                  Hệ thống cơ sở
                </a>
              </li>
              <li>
                <a href="#faq" className="transition-colors hover:text-emerald-400">
                  Câu hỏi thường gặp
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3 md:col-span-2">
            <h3 className="font-display text-sm font-bold text-white">Tài khoản</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <Link to="/login" className="transition-colors hover:text-emerald-400">
                  Đăng nhập
                </Link>
              </li>
              <li>
                <Link to="/register" className="transition-colors hover:text-emerald-400">
                  Đăng ký hội viên
                </Link>
              </li>
              <li>
                <Link to="/forgot-password" className="transition-colors hover:text-emerald-400">
                  Khôi phục mật khẩu
                </Link>
              </li>
              <li>
                <Link to="/verify-email" className="transition-colors hover:text-emerald-400">
                  Xác thực email
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 md:col-span-2">
            <h3 className="font-display text-sm font-bold text-white">Liên hệ</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>TP. Hồ Chí Minh</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span className="tabular-nums">028-3822-1001</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2 font-medium text-slate-400">
            <Dumbbell className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <span translate="no">SmartGym</span>
          </div>
          <p>© {new Date().getFullYear()} SmartGym. Bảo lưu mọi quyền.</p>
        </div>
      </div>
    </footer>
  );
}
