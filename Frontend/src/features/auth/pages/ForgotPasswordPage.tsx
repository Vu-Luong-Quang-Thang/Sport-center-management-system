import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, MailCheck, ShieldCheck } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiError } from '@/lib/apiClient';
import { authApi } from '../api/authApi';
import { AuthShell } from '../components/AuthShell';

type RecoveryStep = 'request' | 'verify' | 'reset';

const STEPS = [
  { num: 1, label: 'Gửi OTP' },
  { num: 2, label: 'Xác nhận' },
  { num: 3, label: 'Mật khẩu mới' },
] as const;

export function ForgotPasswordPage() {
  const navigate = useNavigate();

  const [step, setStep] = useState<RecoveryStep>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleRequestOtp = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setInfo(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Vui lòng nhập email tài khoản của bạn.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await authApi.forgotPassword({ email: trimmedEmail });
      setInfo(response.message);
      setStep('verify');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể gửi mã OTP. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setInfo(null);

    const trimmedToken = token.trim();
    if (!trimmedToken) {
      setError('Vui lòng nhập mã OTP đã nhận.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await authApi.verifyResetToken({
        email: email.trim(),
        token: trimmedToken,
      });
      setInfo(response.message);
      setStep('reset');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Mã OTP không hợp lệ hoặc đã hết hạn.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      const response = await authApi.forgotPassword({ email: email.trim() });
      setInfo(response.message || 'Đã gửi lại mã OTP mới.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể gửi lại mã OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setInfo(null);

    if (newPassword.length < 6 || newPassword.length > 128) {
      setError('Mật khẩu mới phải từ 6 đến 128 ký tự.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await authApi.resetPassword({
        email: email.trim(),
        token: token.trim(),
        newPassword,
      });
      navigate('/login', {
        replace: true,
        state: {
          notice: response.message || 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.',
        },
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể đặt lại mật khẩu.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepIndex = step === 'request' ? 1 : step === 'verify' ? 2 : 3;

  return (
    <AuthShell
      title="Khôi phục mật khẩu"
      subtitle="Xác thực qua mã OTP một lần (hiệu lực 15 phút) để đặt lại mật khẩu mới."
      footer={
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 transition-colors hover:text-emerald-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại đăng nhập
        </Link>
      }
    >
      <ol aria-label="Các bước khôi phục mật khẩu" className="mb-5 flex items-center gap-2 text-xs font-semibold">
        {STEPS.map((item) => (
          <li
            key={item.num}
            aria-current={stepIndex === item.num ? 'step' : undefined}
            className={`flex-1 rounded-lg px-2 py-1.5 text-center transition-colors ${
              stepIndex === item.num
                ? 'bg-emerald-600 text-white shadow-xs'
                : stepIndex > item.num
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                  : 'bg-slate-100 text-slate-500'
            }`}
          >
            {item.num}. {item.label}
          </li>
        ))}
      </ol>

      <div className="space-y-4">
        {error ? <AlertBanner variant="error" message={error} /> : null}
        {info ? <AlertBanner variant="success" message={info} /> : null}

        {step === 'request' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-700">
                Email đã đăng ký
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@smartgym.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <MailCheck className="h-4 w-4" aria-hidden="true" />
              )}
              {submitting ? 'Đang gửi mã OTP…' : 'Gửi mã OTP'}
            </button>
          </form>
        ) : null}

        {step === 'verify' ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
            <AlertBanner
              variant="info"
              message={`Vui lòng kiểm tra hộp thư đến của ${email.trim()} và nhập mã OTP gồm 6 chữ số để tiếp tục.`}
            />

            <div className="space-y-1.5">
              <label htmlFor="forgot-otp" className="block text-sm font-medium text-slate-700">
                Mã OTP
              </label>
              <input
                id="forgot-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                spellCheck={false}
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Nhập mã OTP 6 chữ số"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setError(null);
                  setInfo(null);
                  setStep('request');
                }}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-60"
              >
                Đổi email
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleResendOtp}
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-60"
              >
                Gửi lại OTP
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                )}
                {submitting ? 'Đang kiểm tra…' : 'Xác nhận OTP'}
              </button>
            </div>
          </form>
        ) : null}

        {step === 'reset' ? (
          <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="reset-new-password" className="block text-sm font-medium text-slate-700">
                Mật khẩu mới
              </label>
              <div className="relative">
                <input
                  id="reset-new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Từ 6 đến 128 ký tự"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition-colors hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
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

            <div className="space-y-1.5">
              <label htmlFor="reset-confirm-password" className="block text-sm font-medium text-slate-700">
                Xác nhận mật khẩu mới
              </label>
              <input
                id="reset-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              {submitting ? 'Đang cập nhật…' : 'Đặt lại mật khẩu'}
            </button>
          </form>
        ) : null}
      </div>
    </AuthShell>
  );
}
