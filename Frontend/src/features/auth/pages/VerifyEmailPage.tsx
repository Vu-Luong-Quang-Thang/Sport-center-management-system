import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { toast } from 'sonner';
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
      const msg = response.message || 'Đã gửi mã xác thực tới email của bạn.';
      setMessage(msg);
      toast.success(msg);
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
      const msg = response.message || 'Xác thực địa chỉ email thành công!';
      setMessage(msg);
      toast.success(msg);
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
      subtitle="Nhận và nhập mã OTP (hiệu lực 24 giờ) để xác nhận email tài khoản SmartGym."
      footer={
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 rounded font-semibold text-emerald-700 transition-colors hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại đăng nhập</span>
        </Link>
      }
    >
      <div className="space-y-4">
        {error ? <AlertBanner variant="error" message={error} /> : null}
        {message ? <AlertBanner variant="success" message={message} /> : null}

        {verified ? (
          <Link
            to="/login"
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Tiếp tục đăng nhập</span>
          </Link>
        ) : !otpSent ? (
          <form onSubmit={handleRequestCode} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="verify-email" className="block text-sm font-medium text-slate-700">
                Địa chỉ email
              </label>
              <input
                id="verify-email"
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

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Mail className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{submitting ? 'Đang gửi mã…' : 'Gửi mã xác thực'}</span>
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
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                spellCheck={false}
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Nhập mã OTP…"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 transition-colors focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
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
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                Gửi lại
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{submitting ? 'Đang xác nhận…' : 'Xác thực email'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
