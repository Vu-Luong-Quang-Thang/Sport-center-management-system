import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { canRoleAccessPath } from '@/config/navigation';
import { ApiError } from '@/lib/apiClient';
import { getRoleHomePath, normalizeRole } from '@/lib/roles';
import { AuthShell } from '../components/AuthShell';
import { useAuth } from '../context/AuthContext';

interface LocationState {
  from?: { pathname?: string };
  notice?: string;
}

const DEMO_ACCOUNTS = [
  { label: 'Quản lý', email: 'manager@smartgym.com' },
  { label: 'Lễ tân', email: 'receptionist01@smartgym.com' },
  { label: 'HLV', email: 'coach01@smartgym.com' },
  { label: 'Hội viên', email: 'member01@smartgym.com' },
] as const;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login({ email: trimmedEmail, password });
      const userRole = normalizeRole(user.role);
      const redirectTo = state?.from?.pathname;
      const safeTarget =
        redirectTo && canRoleAccessPath(userRole, redirectTo)
          ? redirectTo
          : getRoleHomePath(user.role);
      toast.success(`Chào mừng ${user.fullName} quay trở lại!`);
      navigate(safeTarget, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Đăng nhập thất bại. Vui lòng kiểm tra thông tin và thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Đăng nhập"
      subtitle="Sử dụng tài khoản SmartGym của bạn để truy cập hệ thống."
      footer={
        <div className="space-y-2">
          <p>
            Chưa có tài khoản hội viên?{' '}
            <Link
              to="/register"
              className="rounded font-semibold text-emerald-700 transition-colors hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              Đăng ký ngay
            </Link>
          </p>
          <p className="text-xs text-slate-500">
            Cần xác thực email?{' '}
            <Link
              to="/verify-email"
              className="rounded font-medium text-slate-700 underline transition-colors hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              Nhập mã OTP xác thực
            </Link>
          </p>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {state?.notice ? <AlertBanner variant="success" message={state.notice} /> : null}
        {error ? <AlertBanner variant="error" message={error} /> : null}

        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@smartgym.com…"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
              Mật khẩu
            </label>
            <Link
              to="/forgot-password"
              className="rounded text-xs font-semibold text-emerald-700 transition-colors hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu…"
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogIn className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{submitting ? 'Đang đăng nhập…' : 'Đăng nhập'}</span>
        </button>

        {import.meta.env.DEV ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs font-semibold text-slate-600">
              Điền nhanh email kiểm thử (môi trường phát triển)
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => setEmail(acc.email)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-emerald-400 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </form>
    </AuthShell>
  );
}
