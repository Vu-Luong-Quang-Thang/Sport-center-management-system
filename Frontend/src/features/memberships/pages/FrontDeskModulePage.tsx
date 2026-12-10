import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, CalendarCheck2, CheckCircle2, ClipboardPlus, CreditCard,
  LoaderCircle, RefreshCw, Search, ShieldAlert, UserCheck, UserPlus, Users,
} from 'lucide-react';
import { ApiProblemAlert } from '@/components/ui/ApiProblemAlert';
import { useAuth } from '@/features/auth';
import { membershipApi, type FrontDeskRegistrationResult, type PackageItem, type UserProfile } from '../api/membershipApi';

type PortalTab = 'overview' | 'register' | 'lookup';
const fieldClass = 'mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15';
const isPortalTab = (value: string | null): value is PortalTab => value === 'overview' || value === 'register' || value === 'lookup';

export function FrontDeskModulePage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const tab: PortalTab = isPortalTab(requestedTab) ? requestedTab : 'overview';
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [query, setQuery] = useState('');

  const setTab = (next: PortalTab) => setSearchParams(next === 'overview' ? {} : { tab: next });
  const loadPortalData = useCallback(async () => {
    setLoading(true); setLoadError(null);
    const [packagesResult, membersResult] = await Promise.allSettled([membershipApi.getPackages(), membershipApi.getUsers()]);
    if (packagesResult.status === 'fulfilled') setPackages(packagesResult.value);
    if (membersResult.status === 'fulfilled') setMembers(membersResult.value);
    if (packagesResult.status === 'rejected' || membersResult.status === 'rejected') {
      setLoadError(membersResult.status === 'rejected' ? membersResult.reason : packagesResult.status === 'rejected' ? packagesResult.reason : new Error('Không tải được dữ liệu quầy lễ tân.'));
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadPortalData(); }, [loadPortalData]);
  const memberAccounts = useMemo(() => members.filter((item) => item.role.trim().toLowerCase() === 'member'), [members]);
  const activeMembers = useMemo(() => memberAccounts.filter((item) => item.isActive), [memberAccounts]);
  const filteredMembers = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase('vi');
    if (!keyword) return memberAccounts;
    return memberAccounts.filter((item) => [item.fullName, item.memberCode, item.phoneNumber, item.email].filter(Boolean).some((value) => value!.toLocaleLowerCase('vi').includes(keyword)));
  }, [memberAccounts, query]);

  return <div className="space-y-6">
    <header className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 p-6 text-white shadow-xl sm:p-8">
      <div className="absolute -top-24 -right-20 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl" />
      <div className="absolute -bottom-28 left-1/3 h-56 w-56 rounded-full bg-teal-500/10 blur-3xl" />
      <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        <div><span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300"><UserCheck className="h-3.5 w-3.5" />Cổng nghiệp vụ Lễ tân</span><h1 className="mt-4 text-3xl font-black tracking-tight">Xin chào, {user?.fullName ?? 'Nhân viên lễ tân'}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Đăng ký hội viên mới, tra cứu hồ sơ và hỗ trợ đặt lớp bằng dữ liệu trực tiếp từ hệ thống SmartGym.</p></div>
        <div className="flex flex-wrap gap-3"><button type="button" onClick={() => setTab('register')} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-300"><UserPlus className="h-4 w-4" />Đăng ký mới</button><button type="button" onClick={() => setTab('lookup')} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-bold text-white backdrop-blur-sm hover:bg-white/15"><Search className="h-4 w-4" />Tra cứu hội viên</button></div>
      </div>
    </header>

    <nav className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
      <PortalTabButton active={tab === 'overview'} onClick={() => setTab('overview')} icon={UserCheck}>Tổng quan ca trực</PortalTabButton>
      <PortalTabButton active={tab === 'register'} onClick={() => setTab('register')} icon={ClipboardPlus}>Đăng ký mới</PortalTabButton>
      <PortalTabButton active={tab === 'lookup'} onClick={() => setTab('lookup')} icon={Search}>Tra cứu hội viên</PortalTabButton>
      <Link to="/bookings" className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"><CalendarCheck2 className="h-4 w-4" />Lớp học & đặt hộ</Link>
    </nav>

    {loadError !== null ? <div className="space-y-3"><ApiProblemAlert error={loadError} fallback="Không tải được đầy đủ dữ liệu quầy lễ tân." /><button type="button" onClick={() => void loadPortalData()} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700"><RefreshCw className="h-4 w-4" />Tải lại dữ liệu</button></div> : null}
    {tab === 'overview' ? <ReceptionOverview loading={loading} totalMembers={memberAccounts.length} activeMembers={activeMembers.length} packages={packages.length} onRegister={() => setTab('register')} onLookup={() => setTab('lookup')} /> : null}
    {tab === 'register' ? <RegistrationPanel packages={packages} loadingPackages={loading} onRegistered={loadPortalData} /> : null}
    {tab === 'lookup' ? <MemberLookupPanel loading={loading} query={query} onQueryChange={setQuery} members={filteredMembers} /> : null}
  </div>;
}

function ReceptionOverview({ loading, totalMembers, activeMembers, packages, onRegister, onLookup }: { loading: boolean; totalMembers: number; activeMembers: number; packages: number; onRegister: () => void; onLookup: () => void }) {
  const stats = [{ label: 'Tổng số hội viên', value: totalMembers, hint: 'tài khoản Member', icon: Users }, { label: 'Đang hoạt động', value: activeMembers, hint: 'hội viên hợp lệ', icon: CheckCircle2 }, { label: 'Gói đang mở bán', value: packages, hint: 'lựa chọn đăng ký', icon: CreditCard }];
  return <div className="space-y-6">
    <section className="grid gap-4 md:grid-cols-3">{stats.map(({ label, value, hint, icon: Icon }) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-300 hover:shadow-md"><div className="flex items-center justify-between gap-3"><span className="text-xs font-bold tracking-wider text-slate-500 uppercase">{label}</span><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Icon className="h-4.5 w-4.5" /></span></div><p className="mt-3 text-3xl font-black text-slate-950">{loading ? '…' : value}</p><p className="mt-1 text-xs font-medium text-emerald-700">{hint}</p></article>)}</section>
    <section className="grid gap-5 lg:grid-cols-3"><QuickAction icon={UserPlus} title="Đăng ký hội viên mới" description="Tạo tài khoản Member và subscription trong một giao dịch an toàn." onClick={onRegister} /><QuickAction icon={Search} title="Tra cứu hội viên" description="Tìm theo tên, mã hội viên, số điện thoại hoặc email." onClick={onLookup} /><Link to="/bookings" className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white"><CalendarCheck2 className="h-5 w-5" /></span><h2 className="mt-4 font-extrabold text-slate-950">Đặt lớp cho hội viên</h2><p className="mt-2 text-sm leading-6 text-slate-600">Chọn lớp đang mở và hỗ trợ đặt hoặc hủy chỗ cho hội viên.</p><span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-emerald-700">Mở danh sách lớp <ArrowRight className="h-4 w-4" /></span></Link></section>
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><div className="flex items-start gap-3"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" /><div><h2 className="font-bold text-amber-950">Các nghiệp vụ chưa bật trong lần tích hợp này</h2><p className="mt-1 text-sm leading-6 text-amber-900/80">Check-in/Check-out cần endpoint Flow 4; thu tiền tại quầy và hóa đơn sẽ được nối trong phần Payment Flow tiếp theo. Portal không dùng dữ liệu giả để mô phỏng các nghiệp vụ này.</p></div></div></section>
  </div>;
}

function RegistrationPanel({ packages, loadingPackages, onRegistered }: { packages: PackageItem[]; loadingPackages: boolean; onRegistered: () => Promise<void> }) {
  const [submitting, setSubmitting] = useState(false); const [error, setError] = useState<unknown>(null); const [result, setResult] = useState<FrontDeskRegistrationResult | null>(null);
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(null); setResult(null); setSubmitting(true); const formElement = event.currentTarget; const form = new FormData(formElement); const value = (key: string) => String(form.get(key) ?? '').trim();
    try { const registered = await membershipApi.registerAtFrontDesk({ fullName: value('fullName'), email: value('email'), phoneNumber: value('phoneNumber'), dateOfBirth: value('dateOfBirth') || null, gender: value('gender') || null, emergencyContact: value('emergencyContact') || null, address: value('address') || null, packageId: value('packageId'), billingPeriod: value('billingPeriod') as 'monthly' | 'yearly', paymentMethod: value('paymentMethod') as 'cash' | 'bank_transfer' }); setResult(registered); formElement.reset(); await onRegistered(); } catch (err) { setError(err instanceof Error ? err : 'Không thể đăng ký hội viên tại quầy.'); } finally { setSubmitting(false); }
  };
  return <section className="space-y-5">
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"><p className="text-xs font-bold tracking-wider text-emerald-700 uppercase">Thêm hồ sơ & mua gói</p><h2 className="mt-1 text-2xl font-black text-slate-950">Đăng ký hội viên mới</h2><p className="mt-2 text-sm leading-6 text-slate-600">Tài khoản và gói hội viên được tạo trong một request có transaction. Hệ thống không tạo hoặc hiển thị mật khẩu mặc định.</p></div>
    {error !== null ? <ApiProblemAlert error={error} fallback="Không thể hoàn tất đăng ký tại quầy." /> : null}
    {result ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 shadow-xs"><div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" /><div><h2 className="font-extrabold">Đăng ký thành công</h2><p className="mt-2 text-sm">Hội viên: {result.fullName} · Mã hội viên: <strong className="font-mono">{result.memberCode}</strong></p><p className="text-sm">Gói: {result.subscription.packageName ?? result.subscription.packageId} · Trạng thái: {result.subscription.paymentStatus}</p><p className="mt-3 text-sm leading-6">Hướng dẫn hội viên dùng chức năng Quên mật khẩu với email đã đăng ký để đặt mật khẩu lần đầu.</p><button type="button" onClick={() => setResult(null)} className="mt-3 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-bold">Đăng ký người tiếp theo</button></div></div></div> : null}
    <form onSubmit={handleSubmit} className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-2 sm:p-6">
      <Field label="Họ và tên *" name="fullName" required minLength={2} /><Field label="Số điện thoại *" name="phoneNumber" type="tel" required /><Field label="Email *" name="email" type="email" required hint="Email được dùng để đặt mật khẩu lần đầu." /><Field label="Ngày sinh" name="dateOfBirth" type="date" max={new Date().toISOString().slice(0, 10)} />
      <label className="text-sm font-semibold text-slate-700">Giới tính<select name="gender" defaultValue="" className={fieldClass}><option value="">Chưa cung cấp</option><option value="male">Nam</option><option value="female">Nữ</option><option value="other">Khác</option></select></label><Field label="Liên hệ khẩn cấp" name="emergencyContact" /><Field label="Địa chỉ" name="address" wide />
      <label className="text-sm font-semibold text-slate-700">Gói tập *<select name="packageId" required defaultValue="" disabled={loadingPackages || packages.length === 0} className={fieldClass}><option value="" disabled>{loadingPackages ? 'Đang tải gói tập...' : 'Chọn gói đang mở bán'}</option>{packages.map((pkg) => <option key={pkg.id} value={pkg.id}>{pkg.name}</option>)}</select></label>
      <label className="text-sm font-semibold text-slate-700">Chu kỳ thanh toán *<select name="billingPeriod" defaultValue="monthly" className={fieldClass}><option value="monthly">Hàng tháng</option><option value="yearly">Hàng năm</option></select></label><label className="text-sm font-semibold text-slate-700">Phương thức thanh toán *<select name="paymentMethod" defaultValue="cash" className={fieldClass}><option value="cash">Tiền mặt</option><option value="bank_transfer">Chuyển khoản</option></select></label>
      <div className="flex items-end"><button type="submit" disabled={submitting || loadingPackages || packages.length === 0} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-md shadow-emerald-500/15 hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50">{submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}{submitting ? 'Đang tạo hội viên...' : 'Tạo hội viên và gói tập'}</button></div>
    </form>
  </section>;
}

function MemberLookupPanel({ loading, query, onQueryChange, members }: { loading: boolean; query: string; onQueryChange: (value: string) => void; members: UserProfile[] }) {
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"><div className="border-b border-slate-200 p-5 sm:p-6"><p className="text-xs font-bold tracking-wider text-emerald-700 uppercase">Danh sách hệ thống</p><div className="mt-1 flex flex-col justify-between gap-4 md:flex-row md:items-end"><div><h2 className="text-2xl font-black text-slate-950">Tra cứu thông tin hội viên</h2><p className="mt-1 text-sm text-slate-600">Tìm theo họ tên, mã hội viên, số điện thoại hoặc email.</p></div><label className="relative block w-full md:max-w-sm"><Search className="absolute top-3 left-3 h-4 w-4 text-slate-400" /><input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Nhập thông tin cần tìm..." className="w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15" /></label></div></div>
    {loading ? <div className="flex items-center justify-center gap-2 p-14 text-sm font-semibold text-slate-500"><LoaderCircle className="h-5 w-5 animate-spin text-emerald-600" />Đang tải danh sách hội viên...</div> : members.length === 0 ? <div className="p-14 text-center"><Search className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-700">Không tìm thấy hội viên phù hợp.</p></div> : <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-100 text-xs font-bold tracking-wide text-slate-500 uppercase"><tr><th className="px-5 py-3">Hội viên</th><th className="px-5 py-3">Mã hội viên</th><th className="px-5 py-3">Liên hệ</th><th className="px-5 py-3">Trạng thái</th></tr></thead><tbody className="divide-y divide-slate-100">{members.slice(0, 100).map((member) => <tr key={member.id} className="transition hover:bg-emerald-50/40"><td className="px-5 py-4"><div className="flex items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-white">{member.fullName.trim().charAt(0).toLocaleUpperCase('vi') || 'H'}</span><div><p className="font-bold text-slate-900">{member.fullName}</p><p className="text-xs text-slate-500">{member.email ?? 'Chưa có email'}</p></div></div></td><td className="px-5 py-4 font-mono text-xs font-bold text-slate-700">{member.memberCode ?? 'Chưa cấp'}</td><td className="px-5 py-4 text-slate-600">{member.phoneNumber ?? 'Chưa cung cấp'}</td><td className="px-5 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${member.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{member.isActive ? 'Đang hoạt động' : 'Tạm khóa'}</span></td></tr>)}</tbody></table></div>}
  </section>;
}

function PortalTabButton({ active, onClick, icon: Icon, children }: { active: boolean; onClick: () => void; icon: typeof UserCheck; children: string }) { return <button type="button" onClick={onClick} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${active ? 'bg-slate-950 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'}`}><Icon className="h-4 w-4" />{children}</button>; }
function QuickAction({ icon: Icon, title, description, onClick }: { icon: typeof UserPlus; title: string; description: string; onClick: () => void }) { return <button type="button" onClick={onClick} className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white"><Icon className="h-5 w-5" /></span><h2 className="mt-4 font-extrabold text-slate-950">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{description}</p><span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-emerald-700">Mở chức năng <ArrowRight className="h-4 w-4" /></span></button>; }
function Field({ label, name, type = 'text', required = false, minLength, max, hint, wide = false }: { label: string; name: string; type?: string; required?: boolean; minLength?: number; max?: string; hint?: string; wide?: boolean }) { return <label className={`text-sm font-semibold text-slate-700 ${wide ? 'sm:col-span-2' : ''}`}>{label}<input name={name} type={type} required={required} minLength={minLength} max={max} className={fieldClass} />{hint ? <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span> : null}</label>; }
