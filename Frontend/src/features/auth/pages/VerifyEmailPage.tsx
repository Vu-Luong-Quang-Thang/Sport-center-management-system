import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { AlertBanner, Button } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { authApi } from '../api/authApi';
import { AuthShell } from '../components/AuthShell';

export function VerifyEmailPage() {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [verified, setVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleRequestCode = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Vui lòng nhập email cần xác thực.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await authApi.requestEmailVerification({ email: trimmedEmail });
      setMessage(response.message);
      setOtpSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể gửi mã xác thực.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (!token.trim()) {
      setError('Vui lòng nhập mã OTP xác thực.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await authApi.verifyEmail({
        email: email.trim(),
        token: token.trim(),
      });
      setMessage(response.message);
      setVerified(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Mã xác thực không hợp lệ hoặc đã hết hạn.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Xác thực địa chỉ email"
      subtitle="Nhận và nhập mã OTP (hiệu lực 24 giờ) để xác nhận email tài khoản."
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
      <div className="space-y-4">
        {error ? <AlertBanner variant="error" message={error} /> : null}
        {message ? <AlertBanner variant="success" message={message} /> : null}

        {verified ? (
          <div className="space-y-4 rounded-[var(--scms-radius-card)] border border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] p-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[var(--scms-success-border)] bg-[var(--scms-surface)] text-[var(--scms-success-text)]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--scms-text)]">Email đã được xác thực</p>
              <p className="mt-1 text-xs text-[var(--scms-text-secondary)]">
                Bạn có thể đăng nhập ngay bằng tài khoản SmartGym của mình.
              </p>
            </div>
            <Link
              to="/login"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[var(--scms-radius-btn)] bg-[var(--scms-accent)] px-4 text-sm font-bold text-[var(--scms-accent-ink)] shadow-xs transition-colors hover:bg-[var(--scms-accent-hover)]"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Tiếp tục đăng nhập
            </Link>
          </div>
        ) : !otpSent ? (
          <form onSubmit={handleRequestCode} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="verify-email" className="scms-label">
                Địa chỉ email
              </label>
              <input
                id="verify-email"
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
              leftIcon={<Mail className="h-4 w-4" />}
            >
              {submitting ? 'Đang gửi mã...' : 'Gửi mã xác thực'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="verify-otp" className="scms-label">
                Mã OTP xác thực cho{' '}
                <span className="font-mono text-[var(--scms-accent-text)]">{email.trim()}</span>
              </label>
              <input
                id="verify-otp"
                type="text"
                inputMode="numeric"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Nhập mã OTP"
                className="scms-input font-mono tracking-widest placeholder:font-sans placeholder:tracking-normal"
              />
            </div>

            <div className="flex gap-2.5">
              <Button
                type="button"
                variant="secondary"
                disabled={submitting}
                onClick={() => {
                  setOtpSent(false);
                  setError(null);
                  setMessage(null);
                }}
              >
                Gửi lại
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="flex-1"
                loading={submitting}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                {submitting ? 'Đang xác nhận...' : 'Xác thực email'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
