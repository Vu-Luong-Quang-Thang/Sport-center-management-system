import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { AlertBanner, Button } from '@/components/ui';
import { canRoleAccessPath } from '@/config/navigation';
import { ApiError } from '@/lib/apiClient';
import { getRoleHomePath, normalizeRole } from '@/lib/roles';
import { AuthShell } from '../components/AuthShell';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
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
];

export function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const navigateAfterAuth = (userRoleRaw: string) => {
    const userRole = normalizeRole(userRoleRaw);
    const redirectTo = state?.from?.pathname;
    const safeTarget =
      redirectTo && canRoleAccessPath(userRole, redirectTo)
        ? redirectTo
        : getRoleHomePath(userRoleRaw);
    navigate(safeTarget, { replace: true });
  };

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
      navigateAfterAuth(user.role);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Đăng nhập thất bại. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await loginWithGoogle(credential);
      navigateAfterAuth(user.role);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Đăng nhập bằng Google thất bại. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Đăng nhập"
      subtitle="Sử dụng tài khoản SmartGym của bạn để tiếp tục."
      footer={
        <div className="space-y-2">
          <p>
            Chưa có tài khoản hội viên?{' '}
            <Link
              to="/register"
              className="font-semibold text-[var(--scms-accent-text)] transition-colors hover:underline"
            >
              Đăng ký ngay
            </Link>
          </p>
          <p className="text-xs text-[var(--scms-text-muted)]">
            Cần xác thực email?{' '}
            <Link
              to="/verify-email"
              className="font-semibold text-[var(--scms-text-secondary)] underline decoration-[var(--scms-border-strong)] underline-offset-4 transition-colors hover:text-[var(--scms-accent-text)]"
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
          <label htmlFor="login-email" className="scms-label">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@smartgym.com"
            className="scms-input"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="scms-label">
              Mật khẩu
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-[var(--scms-accent-text)] transition-colors hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="scms-input pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[var(--scms-text-muted)] transition-colors hover:text-[var(--scms-text)] focus-visible:outline-2 focus-visible:outline-[var(--scms-accent-hover)]"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={submitting}
          leftIcon={<LogIn className="h-4 w-4" />}
        >
          {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </Button>

        <div className="relative flex items-center py-1">
          <div className="flex-1 border-t border-[var(--scms-border)]" />
          <span className="px-3 text-xs font-medium text-[var(--scms-text-muted)]">
            hoặc tiếp tục với
          </span>
          <div className="flex-1 border-t border-[var(--scms-border)]" />
        </div>

        <GoogleAuthButton
          mode="login"
          disabled={submitting}
          onCredential={handleGoogleCredential}
          onError={setError}
        />

        {import.meta.env.DEV ? (
          <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3.5">
            <p className="text-[11px] font-bold tracking-wider text-[var(--scms-text-muted)] uppercase">
              Điền nhanh email demo (Dev)
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => setEmail(acc.email)}
                  className="rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface)] px-2.5 py-2 text-left transition-colors hover:border-[var(--scms-accent-border)] hover:bg-[var(--scms-accent-bg)]"
                >
                  <span className="block text-xs font-bold text-[var(--scms-text)]">
                    {acc.label}
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[10px] text-[var(--scms-text-muted)]">
                    {acc.email}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </form>
    </AuthShell>
  );
}
