import type { ReactNode } from 'react';
import { CalendarCheck2, Dumbbell, ShieldCheck, Users } from 'lucide-react';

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
    desc: 'Đăng ký trực tuyến, gia hạn linh hoạt và quản lý hồ sơ tập trung.',
  },
  {
    icon: CalendarCheck2,
    title: 'Đặt lớp & Lịch tập thông minh',
    desc: 'Theo dõi sĩ số thực tế, danh sách chờ tự động và lịch dạy theo vai trò.',
  },
  {
    icon: ShieldCheck,
    title: 'Phân quyền 4 vai trò chuẩn',
    desc: 'Quản lý trung tâm, Lễ tân, Huấn luyện viên và Hội viên.',
  },
];

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 p-10 text-white lg:col-span-5 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-teal-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-orange-500/15 blur-3xl"
        />

        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500 text-slate-950 shadow-lg shadow-teal-500/25">
            <Dumbbell className="h-6 w-6" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">SmartGym SCMS</p>
            <p className="text-xs font-medium text-teal-300">Sports Center Management System</p>
          </div>
        </div>

        <div className="relative space-y-6">
          <div className="space-y-3">
            <span className="inline-flex rounded-full bg-teal-500/15 px-3 py-1 text-xs font-semibold text-teal-300 ring-1 ring-teal-400/30">
              Nền tảng vận hành trung tâm thể thao
            </span>
            <h2 className="text-3xl leading-tight font-extrabold tracking-tight text-white">
              Quản trị tập trung, trải nghiệm hội viên mượt mà.
            </h2>
          </div>

          <div className="space-y-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-teal-400 ring-1 ring-slate-700">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{item.title}</p>
                    <p className="text-xs leading-relaxed text-slate-400">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative text-xs text-slate-500">
          © {new Date().getFullYear()} SmartGym SCMS · SWP391
        </p>
      </div>

      <div className="flex flex-col justify-center bg-slate-50 px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">SmartGym SCMS</p>
              <p className="text-xs text-slate-500">Hệ thống quản lý trung tâm thể thao</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6 space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
              <p className="text-sm text-slate-600">{subtitle}</p>
            </div>

            {children}
          </div>

          {footer ? <div className="mt-5 text-center text-sm text-slate-600">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}
