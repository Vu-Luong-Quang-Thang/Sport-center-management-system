import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { AlertBanner, Button, PageHeader, SectionCard } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { authApi } from '../api/authApi';

export function ChangePasswordPage() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!currentPassword) {
      setError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }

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
      const response = await authApi.changePassword({ currentPassword, newPassword });
      setSuccess(response.message || 'Đổi mật khẩu thành công.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Đổi mật khẩu thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        eyebrow="Bảo mật tài khoản"
        title="Đổi mật khẩu"
        description="Cập nhật mật khẩu mới định kỳ để bảo vệ tài khoản SmartGym của bạn."
      />

      <SectionCard
        title="Cập nhật thông tin đăng nhập"
        subtitle="Mật khẩu mới cần có độ dài từ 6 đến 128 ký tự."
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowPasswords((prev) => !prev)}
            leftIcon={
              showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />
            }
          >
            {showPasswords ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          </Button>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error ? <AlertBanner variant="error" message={error} /> : null}
          {success ? <AlertBanner variant="success" message={success} /> : null}

          <div className="space-y-1.5">
            <label htmlFor="cp-current" className="scms-label">
              Mật khẩu hiện tại
            </label>
            <input
              id="cp-current"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Nhập mật khẩu đang sử dụng"
              className="scms-input"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="cp-new" className="scms-label">
                Mật khẩu mới
              </label>
              <input
                id="cp-new"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Từ 6 đến 128 ký tự"
                className="scms-input"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cp-confirm" className="scms-label">
                Xác nhận mật khẩu mới
              </label>
              <input
                id="cp-confirm"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                className="scms-input"
              />
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3.5 text-xs text-[var(--scms-text-secondary)]">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--scms-accent-text)]"
              aria-hidden="true"
            />
            <p>
              Nên kết hợp chữ hoa, chữ thường và số. Không dùng lại mật khẩu đã sử dụng trên các
              dịch vụ khác.
            </p>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            leftIcon={<KeyRound className="h-4 w-4" />}
          >
            {submitting ? 'Đang lưu...' : 'Cập nhật mật khẩu'}
          </Button>
        </form>
      </SectionCard>
    </div>
  );
}
