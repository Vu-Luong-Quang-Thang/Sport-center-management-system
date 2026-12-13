import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Eye, EyeOff, KeyRound, MailCheck, ShieldCheck } from 'lucide-react';
import { AlertBanner, Button } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { authApi } from '../api/authApi';
import { AuthShell } from '../components/AuthShell';

type RecoveryStep = 'request' | 'verify' | 'reset';

const STEPS = [
  { num: 1, label: 'Gửi OTP' },
  { num: 2, label: 'Xác nhận' },
  { num: 3, label: 'Đặt mới' },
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
        state: { notice: response.message || 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.' },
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
      subtitle="Xác thực qua mã OTP một lần (hiệu lực 15 phút) để đặt lại mật khẩu."
      footer={
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-semibold text-[var(--scms-accent-text)] transition-colors hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại đăng nhập
        </Link>
      }
    >
      <ol
        aria-label="Tiến trình khôi phục mật khẩu"
        className="mb-5 grid grid-cols-3 gap-2 text-xs"
      >
        {STEPS.map((item) => {
          const isCurrent = stepIndex === item.num;
          const isCompleted = stepIndex > item.num;
          return (
            <li
              key={item.num}
              aria-current={isCurrent ? 'step' : undefined}
              className={`flex items-center justify-center gap-1.5 rounded-[var(--scms-radius-btn)] border px-2 py-2 text-center transition-colors ${
                isCurrent
                  ? 'border-[var(--scms-accent-border)] bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                  : isCompleted
                    ? 'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] font-semibold text-[var(--scms-accent-text)]'
                    : 'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] font-medium text-[var(--scms-text-muted)]'
              }`}
            >
              {isCompleted ? (
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <span className="tabular-nums">{item.num}.</span>
              )}
              <span>{item.label}</span>
            </li>
          );
        })}
      </ol>

      <div className="space-y-4">
        {error ? <AlertBanner variant="error" message={error} /> : null}
        {info ? <AlertBanner variant="success" message={info} /> : null}

        {step === 'request' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="forgot-email" className="scms-label">
                Email đã đăng ký
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@smartgym.com"
                className="scms-input"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              leftIcon={<MailCheck className="h-4 w-4" />}
            >
              {submitting ? 'Đang gửi mã OTP...' : 'Gửi mã OTP'}
            </Button>
          </form>
        ) : null}

        {step === 'verify' ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
            <AlertBanner
              variant="info"
              message={`Nhập mã OTP đã gửi tới ${email.trim()}. Nếu không thấy email trong Hộp thư đến, vui lòng kiểm tra thư mục Thư rác (Spam).`}
            />

            <div className="space-y-1.5">
              <label htmlFor="forgot-otp" className="scms-label">
                Mã OTP
              </label>
              <input
                id="forgot-otp"
                type="text"
                inputMode="numeric"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Nhập mã OTP 6 chữ số"
                className="scms-input font-mono tracking-widest placeholder:font-sans placeholder:tracking-normal"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={submitting}
                onClick={() => {
                  setError(null);
                  setInfo(null);
                  setStep('request');
                }}
              >
                Đổi email
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={submitting}
                onClick={handleResendOtp}
                className="border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] font-semibold text-[var(--scms-accent-text)] hover:opacity-90"
              >
                Gửi lại OTP
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="flex-1"
                loading={submitting}
                leftIcon={<ShieldCheck className="h-4 w-4" />}
              >
                {submitting ? 'Đang kiểm tra...' : 'Xác nhận mã OTP'}
              </Button>
            </div>
          </form>
        ) : null}

        {step === 'reset' ? (
          <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="reset-new-password" className="scms-label">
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

            <div className="space-y-1.5">
              <label htmlFor="reset-confirm-password" className="scms-label">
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
                className="scms-input"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              leftIcon={<KeyRound className="h-4 w-4" />}
            >
              {submitting ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}
            </Button>
          </form>
        ) : null}
      </div>
    </AuthShell>
  );
}
