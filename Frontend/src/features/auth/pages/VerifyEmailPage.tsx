import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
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
          className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:text-teal-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại đăng nhập
        </Link>
      }
    >
      <div className="space-y-4">
        {error ? <AlertBanner variant="error" message={error} /> : null}
        {message ? <AlertBanner variant="success" message={message} /> : null}

        {verified ? (
          <Link
            to="/login"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <CheckCircle2 className="h-4 w-4" />
            Tiếp tục đăng nhập
          </Link>
        ) : !otpSent ? (
          <form onSubmit={handleRequestCode} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="verify-email" className="block text-sm font-medium text-slate-700">
                Địa chỉ email
              </label>
              <input
                id="verify-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@smartgym.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              {submitting ? 'Đang gửi mã...' : 'Gửi mã xác thực'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="verify-otp" className="block text-sm font-medium text-slate-700">
                Mã OTP xác thực cho {email.trim()}
              </label>
              <input
                id="verify-otp"
                type="text"
                inputMode="numeric"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Nhập mã OTP"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setError(null);
                  setMessage(null);
                }}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Gửi lại
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {submitting ? 'Đang xác nhận...' : 'Xác thực email'}
              </button>
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
