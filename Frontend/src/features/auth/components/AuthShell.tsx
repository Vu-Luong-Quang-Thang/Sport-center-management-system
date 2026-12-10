import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarCheck2, ShieldCheck, Users } from 'lucide-react';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: Users,
    title: 'Quản lý Hội viên & Gói tập',
    desc: 'Đăng ký nhanh chóng, gia hạn linh hoạt và quản lý hồ sơ tập trung.',
  },
  {
    icon: CalendarCheck2,
    title: 'Đặt lớp & Lịch tập theo sĩ số thực',
    desc: 'Giữ chỗ tức thời, danh sách chờ tự động và lịch giảng dạy rõ ràng.',
  },
  {
    icon: ShieldCheck,
    title: 'Phân quyền 4 vai trò chuẩn',
    desc: 'Quản lý trung tâm, Lễ tân, Huấn luyện viên và Hội viên.',
  },
] as const;

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:col-span-6 lg:flex xl:p-12">
        <img
          src="/images/auth-bg.jpg"
          alt="Không gian tập luyện SmartGym"
          width={1200}
          height={1600}
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-slate-950/40" />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/30">
              <span className="font-display text-lg font-extrabold tracking-tight" translate="no">
                SG
              </span>
            </div>
            <div className="leading-tight">
              <p
                className="font-display text-lg font-extrabold tracking-wide text-white"
                translate="no"
              >
                SMARTGYM
              </p>
              <p className="text-xs font-medium text-emerald-300">Trung tâm Thể thao Đa bộ môn</p>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Trang chủ</span>
          </Link>
        </div>

        <div className="relative z-10 my-auto space-y-6 py-8">
          <div className="space-y-3">
            <h2 className="font-display text-4xl leading-[1.12] font-extrabold tracking-tight text-white xl:text-5xl">
              Năng lượng cho mọi chuyển động.
            </h2>
            <p className="max-w-md text-base leading-relaxed text-slate-300">
              Một nền tảng thống nhất cho hội viên, lớp học nhóm, thanh toán VNPay minh bạch và
              quản trị trung tâm thể thao hiện đại.
            </p>
          </div>

          <div className="grid gap-3 pt-2">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-slate-900/60 p-4 backdrop-blur-md"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-xs font-medium text-slate-400">
          © {new Date().getFullYear()} SmartGym · Bảo mật dữ liệu vận hành
        </p>
      </section>

      <main className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:col-span-6">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <Link
              to="/"
              className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                <span className="font-display text-base font-extrabold" translate="no">
                  SG
                </span>
              </div>
              <div className="leading-tight">
                <p
                  className="font-display text-base font-extrabold tracking-wide text-slate-900"
                  translate="no"
                >
                  SMARTGYM
                </p>
                <p className="text-xs font-medium text-emerald-700">Trung tâm Thể thao</p>
              </div>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition-colors hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trang chủ</span>
            </Link>
          </div>

          <div className="surface-card rounded-2xl p-6 sm:p-8">
            <div className="mb-6 space-y-1.5">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
                {title}
              </h1>
              <p className="text-sm leading-relaxed text-slate-600">{subtitle}</p>
            </div>

            {children}
          </div>

          {footer ? <div className="mt-5 text-center text-sm text-slate-600">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
