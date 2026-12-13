import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarCheck2, Dumbbell, ShieldCheck, Users } from 'lucide-react';
import { ThemeModeToggle } from '@/components/ui';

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
    desc: 'Đăng ký tại quầy hoặc trực tuyến, gia hạn linh hoạt và quản lý hồ sơ tập trung.',
  },
  {
    icon: CalendarCheck2,
    title: 'Đặt lớp & Lịch tập thông minh',
    desc: 'Kiểm soát sĩ số lớp nhóm, danh sách chờ tự động và lịch dạy theo vai trò.',
  },
  {
    icon: ShieldCheck,
    title: 'Phân quyền 4 vai trò chuẩn',
    desc: 'Quản lý trung tâm, Lễ tân, Huấn luyện viên và Hội viên đồng bộ.',
  },
];

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="grid min-h-screen bg-[var(--scms-bg)] text-[var(--scms-text)] lg:grid-cols-12">
      {/* Left Athletic Showcase Panel — Always Stark #0A0806 + #D6FF68 Lime */}
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-white/10 bg-[#0A0806] p-10 text-white lg:col-span-6 lg:flex xl:p-12">
        <img
          src="/images/auth-bg.jpg"
          alt="Không gian tập luyện SmartGym"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0806] via-[#0A0806]/80 to-[#0A0806]/50" />

        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-[2px] bg-[#D6FF68] text-[#0A0806]">
              <Dumbbell className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="font-display text-xl font-extrabold tracking-wider text-white uppercase">
                SMARTGYM
              </span>
              <span className="text-[10px] font-bold tracking-[0.2em] text-[#D6FF68] uppercase">
                Sports Center OS
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/25 bg-white/5 px-3.5 py-1.5 text-xs font-bold tracking-wider text-white uppercase backdrop-blur-xs transition-colors hover:border-[#D6FF68] hover:text-[#D6FF68]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Trang chủ
          </Link>
        </div>

        <div className="relative z-10 my-auto space-y-6 py-8">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 rounded-[2px] bg-[#D6FF68] px-3 py-1 text-[11px] font-extrabold tracking-[0.16em] text-[#0A0806] uppercase">
              Vận hành đa bộ môn
            </span>
            <h2 className="font-editorial text-4xl leading-[1.02] tracking-tight text-white uppercase xl:text-5xl">
              Năng lượng cho
              <br />
              <span className="text-[#D6FF68]">mọi chuyển động.</span>
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-white/75 sm:text-base">
              Nền tảng hợp nhất cho hội viên, lịch lớp nhóm, thanh toán VNPay và vận hành trung tâm
              thể thao chuyên nghiệp.
            </p>
          </div>

          <div className="grid gap-3 pt-2">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-[2px] border border-white/15 bg-black/50 p-4 backdrop-blur-xs"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] bg-[#D6FF68]/15 text-[#D6FF68] ring-1 ring-[#D6FF68]/35">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/70">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-xs font-medium text-white/50">
          © {new Date().getFullYear()} SmartGym SCMS · Hệ thống quản lý trung tâm thể thao
        </p>
      </section>

      {/* Right Adaptive Form Surface — Crisp Light / TailAdmin Dark */}
      <div className="relative flex flex-col justify-between bg-[var(--scms-bg)] px-4 py-6 sm:px-8 lg:col-span-6 lg:py-8">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#a3e635] text-[#090b10]">
              <Dumbbell className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-extrabold tracking-wide text-[var(--scms-text)]">
                SMARTGYM
              </p>
              <p className="text-[10px] font-bold tracking-wider text-[var(--scms-accent-text)] uppercase">
                Sports Center OS
              </p>
            </div>
          </Link>

          <div className="ml-auto flex items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--scms-text-secondary)] transition-colors hover:border-[var(--scms-border-strong)] hover:text-[var(--scms-text)] lg:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Trang chủ
            </Link>
            <ThemeModeToggle />
          </div>
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-8">
          <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-6 shadow-[var(--scms-shadow-card)] sm:p-8">
            <div className="mb-6 space-y-1.5 border-b border-[var(--scms-border)] pb-5">
              <h1 className="text-2xl font-extrabold tracking-tight text-[var(--scms-text)]">
                {title}
              </h1>
              <p className="text-sm text-[var(--scms-text-muted)]">{subtitle}</p>
            </div>

            {children}
          </div>

          {footer ? (
            <div className="mt-5 text-center text-sm text-[var(--scms-text-muted)]">{footer}</div>
          ) : null}
        </div>

        <p className="text-center text-xs text-[var(--scms-text-muted)] lg:text-right">
          SmartGym SCMS · Hỗ trợ chế độ Sáng &amp; Tối
        </p>
      </div>
    </div>
  );
}
