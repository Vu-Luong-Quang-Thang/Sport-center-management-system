import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { ROLE_LABELS, getRoleHomePath } from '@/lib/roles';
import { useAuth } from '../context/AuthContext';

export function UnauthorizedPage() {
  const { role, isAuthenticated } = useAuth();
  const target = isAuthenticated ? getRoleHomePath(role) : '/login';

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">Không có quyền truy cập</h1>
        <p className="mt-2 text-sm text-slate-600">
          {role
            ? `Vai trò hiện tại của bạn (${ROLE_LABELS[role]}) không được phép mở trang này.`
            : 'Bạn không có quyền truy cập trang này.'}
        </p>
        <Link
          to={target}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay về trang chính
        </Link>
      </div>
    </div>
  );
}
