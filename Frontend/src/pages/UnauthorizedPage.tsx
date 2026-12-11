import { Link } from 'react-router-dom';
import { ArrowLeft, Home, ShieldAlert } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/features/auth';
import { ROLE_LABELS, getRoleHomePath } from '@/lib/roles';

export function UnauthorizedPage() {
  const { role, isAuthenticated } = useAuth();
  const target = isAuthenticated ? getRoleHomePath(role) : '/login';

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <Link
        to="/"
        className="mb-8 inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
          <span className="font-display text-base font-extrabold">SG</span>
        </div>
        <span className="font-display text-lg font-extrabold tracking-wider text-slate-900">
          SMARTGYM
        </span>
      </Link>

      <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/80">
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
        </div>

        <div className="mt-4 flex justify-center">
          <StatusBadge tone="rose">403 · Không đủ quyền</StatusBadge>
        </div>

        <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-slate-900">
          Không có quyền truy cập
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {role
            ? `Tài khoản hiện tại (${ROLE_LABELS[role]}) không được cấp quyền truy cập khu vực này.`
            : 'Bạn cần đăng nhập bằng tài khoản có quyền phù hợp để truy cập trang này.'}
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            to={target}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {isAuthenticated ? 'Về bảng điều khiển' : 'Đi tới đăng nhập'}
          </Link>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Trang chủ
          </Link>
        </div>
      </div>
    </main>
  );
}
