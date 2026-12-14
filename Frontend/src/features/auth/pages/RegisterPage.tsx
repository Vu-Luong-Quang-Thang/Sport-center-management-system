import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { AlertBanner, Button } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { getRoleHomePath } from '@/lib/roles';
import { AuthShell } from '../components/AuthShell';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const { register, registerWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [gender, setGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    if (trimmedName.length < 2) {
      setError('Họ và tên phải có ít nhất 2 ký tự.');
      return;
    }

    if (!trimmedEmail) {
      setError('Vui lòng nhập địa chỉ email.');
      return;
    }

    if (password.length < 6 || password.length > 128) {
      setError('Mật khẩu phải từ 6 đến 128 ký tự.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        fullName: trimmedName,
        email: trimmedEmail,
        password,
        phoneNumber: phoneNumber.trim() || null,
        gender: gender || null,
        dateOfBirth: dateOfBirth || null,
      });
      navigate(getRoleHomePath(user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Đăng ký thất bại. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await registerWithGoogle(credential);
      navigate(getRoleHomePath(user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Đăng ký bằng Google thất bại. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Đăng ký tài khoản hội viên"
      subtitle="Tạo tài khoản SmartGym để đăng ký gói tập và đặt lịch lớp nhóm."
      footer={
        <p>
          Đã có tài khoản?{' '}
          <Link
            to="/login"
            className="font-semibold text-[var(--scms-accent-text)] transition-colors hover:underline"
          >
            Đăng nhập
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? <AlertBanner variant="error" message={error} /> : null}

        <div className="space-y-1.5">
          <label htmlFor="reg-fullname" className="scms-label">
            Họ và tên <span className="text-[var(--scms-danger)]">*</span>
          </label>
          <input
            id="reg-fullname"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nguyễn Văn A"
            className="scms-input"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-email" className="scms-label">
            Email <span className="text-[var(--scms-danger)]">*</span>
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="hoivien@example.com"
            className="scms-input"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="reg-phone" className="scms-label">
              Số điện thoại
            </label>
            <input
              id="reg-phone"
              type="tel"
              autoComplete="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="0901234567"
              className="scms-input"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-gender" className="scms-label">
              Giới tính
            </label>
            <select
              id="reg-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="scms-select"
            >
              <option value="">Chọn giới tính</option>
              <option value="male">Nam</option>
              <option value="female">Nữ</option>
              <option value="other">Khác</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-dob" className="scms-label">
            Ngày sinh
          </label>
          <input
            id="reg-dob"
            type="date"
            max={new Date().toISOString().split('T')[0]}
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            className="scms-input"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-password" className="scms-label">
            Mật khẩu <span className="text-[var(--scms-danger)]">*</span>
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
          <label htmlFor="reg-confirm" className="scms-label">
            Xác nhận mật khẩu <span className="text-[var(--scms-danger)]">*</span>
          </label>
          <input
            id="reg-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Nhập lại mật khẩu"
            className="scms-input"
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={submitting}
          leftIcon={<UserPlus className="h-4 w-4" />}
        >
          {submitting ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
        </Button>

        <div className="relative flex items-center py-1">
          <div className="flex-1 border-t border-[var(--scms-border)]" />
          <span className="px-3 text-xs font-medium text-[var(--scms-text-muted)]">
            hoặc tiếp tục với
          </span>
          <div className="flex-1 border-t border-[var(--scms-border)]" />
        </div>

        <GoogleAuthButton
          mode="register"
          disabled={submitting}
          onCredential={handleGoogleCredential}
          onError={setError}
        />
      </form>
    </AuthShell>
  );
}
