import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiProblemAlert } from '@/components/ui/ApiProblemAlert';
import { membershipApi, type FrontDeskRegistrationResult, type PackageItem } from '../api/membershipApi';

const fieldClass = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';

export function FrontDeskModulePage() {
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<FrontDeskRegistrationResult | null>(null);

  useEffect(() => {
    membershipApi.getPackages().then(setPackages).catch((err) => {
      setError(err instanceof Error ? err : 'Không tải được danh sách package.');
    }).finally(() => setLoadingPackages(false));
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(null); setResult(null); setSubmitting(true);
    const formElement = event.currentTarget;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim();
    try {
      const registered = await membershipApi.registerAtFrontDesk({
        fullName: value('fullName'), email: value('email'), phoneNumber: value('phoneNumber'),
        dateOfBirth: value('dateOfBirth') || null, gender: value('gender') || null,
        emergencyContact: value('emergencyContact') || null, address: value('address') || null,
        packageId: value('packageId'), billingPeriod: value('billingPeriod') as 'monthly' | 'yearly',
        paymentMethod: value('paymentMethod') as 'cash' | 'bank_transfer',
      });
      setResult(registered); formElement.reset();
    } catch (err) {
      setError(err instanceof Error ? err : 'Không thể đăng ký hội viên tại quầy.');
    } finally { setSubmitting(false); }
  };

  return <div className="mx-auto max-w-4xl space-y-5">
    <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <h1 className="mt-1 text-2xl font-bold text-slate-900">Đăng ký hội viên tại quầy</h1>
      <p className="mt-1 text-sm text-slate-600">Tạo member và subscription qua một request có transaction ở Backend. Không tạo hoặc hiển thị mật khẩu mặc định.</p>
    </header>

    {error !== null && <ApiProblemAlert error={error} fallback="Không thể hoàn tất đăng ký tại quầy." />}
    {result && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
      <h2 className="font-bold">Đăng ký thành công</h2>
      <p className="mt-2 text-sm">Hội viên: {result.fullName} · Mã hội viên: <strong className="font-mono">{result.memberCode}</strong></p>
      <p className="text-sm">Gói: {result.subscription.packageName ?? result.subscription.packageId} · Trạng thái thanh toán: {result.subscription.paymentStatus}</p>
      <p className="mt-3 text-sm">Tài khoản được tạo không có mật khẩu mặc định. Hướng dẫn hội viên dùng chức năng <strong>Quên mật khẩu</strong> với email đã đăng ký để đặt mật khẩu lần đầu. Bản ghi cần có email để thực hiện luồng này.</p>
      <p className="mt-2 text-sm">Subscription mới đang chờ thanh toán. Tiếp tục ở trang <Link to="/payments" className="font-semibold text-teal-800 underline">Thanh toán & hóa đơn</Link> để lập hóa đơn và ghi nhận thu tiền.</p>
      <button type="button" onClick={() => setResult(null)} className="mt-3 rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold">Đăng ký người tiếp theo</button>
    </div>}

    <form onSubmit={handleSubmit} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:grid-cols-2">
      <label className="text-sm font-medium text-slate-700">Họ và tên *<input name="fullName" required minLength={2} className={fieldClass} /></label>
      <label className="text-sm font-medium text-slate-700">Số điện thoại *<input name="phoneNumber" type="tel" required className={fieldClass} /></label>
      <label className="text-sm font-medium text-slate-700">Email *<input name="email" type="email" required maxLength={100} className={fieldClass} /><span className="mt-1 block text-xs text-slate-500">Dùng email này trong chức năng Quên mật khẩu để đặt mật khẩu lần đầu.</span></label>
      <label className="text-sm font-medium text-slate-700">Ngày sinh<input name="dateOfBirth" type="date" max={new Date().toISOString().slice(0, 10)} className={fieldClass} /></label>
      <label className="text-sm font-medium text-slate-700">Giới tính<select name="gender" defaultValue="" className={fieldClass}><option value="">Chưa cung cấp</option><option value="male">Nam</option><option value="female">Nữ</option><option value="other">Khác</option></select></label>
      <label className="text-sm font-medium text-slate-700">Liên hệ khẩn cấp<input name="emergencyContact" className={fieldClass} /></label>
      <label className="text-sm font-medium text-slate-700 sm:col-span-2">Địa chỉ<input name="address" className={fieldClass} /></label>
      <label className="text-sm font-medium text-slate-700">Gói tập *<select name="packageId" required defaultValue="" disabled={loadingPackages || packages.length === 0} className={fieldClass}><option value="" disabled>{loadingPackages ? 'Đang tải package...' : 'Chọn package đang mở bán'}</option>{packages.map((pkg) => <option key={pkg.id} value={pkg.id}>{pkg.name} ({pkg.id})</option>)}</select></label>
      <label className="text-sm font-medium text-slate-700">Chu kỳ thanh toán *<select name="billingPeriod" defaultValue="monthly" className={fieldClass}><option value="monthly">Hàng tháng</option><option value="yearly">Hàng năm</option></select></label>
      <label className="text-sm font-medium text-slate-700">Phương thức thanh toán *<select name="paymentMethod" defaultValue="cash" className={fieldClass}><option value="cash">Tiền mặt</option><option value="bank_transfer">Chuyển khoản</option></select></label>
      <div className="flex items-end"><button type="submit" disabled={submitting || loadingPackages || packages.length === 0} className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">{submitting ? 'Đang tạo hội viên...' : 'Tạo hội viên và subscription'}</button></div>
      <p className="text-xs text-slate-500 sm:col-span-2">Chỉ lễ tân hoặc quản lý trung tâm được thực hiện đăng ký tại quầy. Tài khoản và gói hội viên được tạo cùng một lần để tránh dữ liệu dở dang.</p>
    </form>
  </div>;
}
