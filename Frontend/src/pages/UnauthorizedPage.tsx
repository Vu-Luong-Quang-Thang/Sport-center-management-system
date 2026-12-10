import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { ROLE_LABELS, getRoleHomePath } from '@/lib/roles';

export function UnauthorizedPage() {
  const { role, isAuthenticated } = useAuth();
  const target = isAuthenticated ? getRoleHomePath(role) : '/login';

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="surface-card w-full max-w-md rounded-2xl p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/80">
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-slate-900">
          Không có quyền truy cập
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {role
            ? `Vai trò hiện tại của bạn (${ROLE_LABELS[role]}) không được cấp quyền mở trang này.`
            : 'Bạn không có quyền truy cập trang này. Vui lòng đăng nhập bằng tài khoản phù hợp.'}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to={target}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay về trang chính</span>
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            Trang chủ
          </Link>
        </div>
      </div>
    </main>
  );
}
