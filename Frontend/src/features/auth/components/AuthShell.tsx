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
    desc: 'Đăng ký nhanh chóng, gia hạn linh hoạt và theo dõi quyền lợi tập trung.',
  },
  {
    icon: CalendarCheck2,
    title: 'Đặt lớp theo sĩ số thực',
    desc: 'Cập nhật chỗ trống tức thì, danh sách chờ tự động và lịch dạy theo vai trò.',
  },
  {
    icon: ShieldCheck,
    title: 'Phân quyền 4 vai trò chuẩn',
    desc: 'Quản lý trung tâm, Lễ tân, Huấn luyện viên và Hội viên đồng bộ.',
  },
] as const;

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12">
      {/* Left Athletic Brand Panel (Modeled on Sport_Center-main AuthVisual) */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:col-span-6 lg:flex xl:p-12">
        <img
          src="/images/auth-bg.jpg"
          alt="Không gian tập luyện SmartGym"
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25">
              <span className="font-display text-lg font-extrabold tracking-tight">SG</span>
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-display text-lg font-extrabold tracking-wider text-white">
                SMARTGYM
              </span>
              <span className="mt-1 text-[10px] font-bold tracking-widest text-emerald-400 uppercase">
                Sports Center
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Trang chủ
          </Link>
        </div>

        <div className="relative z-10 my-auto space-y-6 py-8">
          <div className="space-y-3">
            <span className="inline-flex rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1 text-xs font-bold tracking-widest text-emerald-300 uppercase backdrop-blur-sm">
              Vận hành đa bộ môn
            </span>
            <h2 className="font-display text-4xl leading-tight font-extrabold tracking-tight text-white xl:text-5xl">
              Năng lượng cho
              <br />
              <span className="bg-gradient-to-r from-emerald-300 to-teal-200 bg-clip-text text-transparent">
                mọi chuyển động.
              </span>
            </h2>
            <p className="max-w-md text-base leading-relaxed text-slate-300">
              Một nền tảng thống nhất cho hội viên, lịch lớp nhóm, thanh toán minh bạch và quản trị
              trung tâm thể thao hiện đại.
            </p>
          </div>

          <div className="grid gap-3 pt-2">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-slate-900/60 p-3.5 backdrop-blur-md"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-xs font-medium text-slate-400">
          © {new Date().getFullYear()} SmartGym · Hệ thống Quản lý Trung tâm Thể thao
        </p>
      </section>

      {/* Right Form Panel */}
      <main className="flex flex-col justify-center bg-slate-50 px-4 py-10 sm:px-8 lg:col-span-6">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <Link
              to="/"
              className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                <span className="font-display text-base font-extrabold">SG</span>
              </div>
              <div className="leading-none">
                <p className="font-display text-base font-extrabold tracking-wide text-slate-900">
                  SMARTGYM
                </p>
                <p className="mt-1 text-[10px] font-bold tracking-wider text-emerald-700 uppercase">
                  Sports Center
                </p>
              </div>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition-colors hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Trang chủ
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-md shadow-slate-900/5 sm:p-8">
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
