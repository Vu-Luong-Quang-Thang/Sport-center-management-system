import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { ROLE_LABELS, getRoleHomePath } from '@/lib/roles';

export function UnauthorizedPage() {
  const { role, isAuthenticated } = useAuth();
  const target = isAuthenticated ? getRoleHomePath(role) : '/login';

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--scms-bg)] px-4 text-[var(--scms-text)]">
      <div className="w-full max-w-md rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-8 text-center shadow-[var(--scms-shadow-card)]">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] text-[var(--scms-danger)]">
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="mt-4 font-mono text-xs font-bold tracking-widest text-[var(--scms-danger-text)] uppercase">
          403 · Không đủ quyền hạn
        </p>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--scms-text)]">
          Không có quyền truy cập
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--scms-text-muted)]">
          {role
            ? `Vai trò hiện tại của bạn (${ROLE_LABELS[role]}) không được phép mở trang này.`
            : 'Bạn không có quyền truy cập trang này.'}
        </p>
        <Link
          to={target}
          className="mt-6 inline-flex items-center gap-2 rounded-[var(--scms-radius-btn)] bg-[var(--scms-accent)] px-5 py-2.5 text-sm font-bold text-[var(--scms-accent-ink)] transition-colors hover:bg-[var(--scms-accent-hover)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay về trang chính
        </Link>
      </div>
    </div>
  );
}
