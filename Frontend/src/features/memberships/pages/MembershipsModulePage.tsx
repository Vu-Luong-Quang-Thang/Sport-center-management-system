import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Award, CheckCircle2, Sparkles } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiProblemAlert } from '@/components/ui/ApiProblemAlert';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useAuth } from '@/features/auth';
import { USER_ROLES } from '@/lib/roles';
import { membershipApi, type PackageItem, type PackageWrite, type SportItem, type SubscriptionItem, type UserProfile, type UserProfileUpdate } from '../api/membershipApi';

const inputClass = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none';
const today = new Date().toISOString().slice(0, 10);
const createEmptyPackageForm = () => ({ id: '', name: '', tagline: '', packageType: 'membership', monthlyPrice: '', yearlyPrice: '', description: '', featuresText: '', benefitsText: '', sportIds: [] as string[], catalogJson: '' });

export function MembershipsModulePage() {
  const { role } = useAuth();
  const isManager = role === USER_ROLES.CENTER_MANAGER;
  const isMember = role === USER_ROLES.MEMBER;
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [sports, setSports] = useState<SportItem[]>([]);
  const [sportsLoading, setSportsLoading] = useState(true);
  const [sportsError, setSportsError] = useState<string | null>(null);
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [packageBillingPeriods, setPackageBillingPeriods] = useState<Record<string, 'monthly' | 'yearly'>>({});
  const [renewalBillingPeriod, setRenewalBillingPeriod] = useState('monthly');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [editingPackage, setEditingPackage] = useState<PackageItem | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<PackageItem | null>(null);
  const [loadingPackageId, setLoadingPackageId] = useState<string | null>(null);
  const [packageForm, setPackageForm] = useState(createEmptyPackageForm);

  useEffect(() => {
    membershipApi.getSports(isManager)
      .then((items) => { setSports(items); setSportsError(null); })
      .catch((err: unknown) => setSportsError(err instanceof Error ? err.message : 'Không tải được danh sách bộ môn.'))
      .finally(() => setSportsLoading(false));
  }, [isManager]);

  const getPackageBillingPeriod = (pkg: PackageItem): 'monthly' | 'yearly' => {
    const selected = packageBillingPeriods[pkg.id];
    if (selected === 'monthly' && pkg.monthlyPrice !== null) return 'monthly';
    if (selected === 'yearly' && pkg.yearlyPrice !== null) return 'yearly';
    if (pkg.monthlyPrice !== null) return 'monthly';
    return 'yearly';
  };

  const load = useCallback(async () => {
    setError(null);
    try {
      const [me, mySubscriptions, packageList] = await Promise.all([
        membershipApi.getMyProfile(), membershipApi.getMySubscriptions(),
        isManager ? membershipApi.getPackagesForManagement() : membershipApi.getPackages(),
      ]);
      setProfile(me); setSubscriptions(mySubscriptions); setPackages(packageList);
    } catch (err) {
      setError(err instanceof Error ? err : 'Không tải được dữ liệu hội viên.');
    } finally { setLoading(false); }
  }, [isManager]);

  useEffect(() => { void load(); }, [load]);

  const runAction = async (action: () => Promise<unknown>, successMessage: string) => {
    setSaving(true); setError(null); setNotice(null);
    try { await action(); setNotice(successMessage); await load(); }
    catch (err) { setError(err instanceof Error ? err : 'Thao tác không thành công.'); }
    finally { setSaving(false); }
  };

  const saveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!profile) return;
    const form = new FormData(event.currentTarget);
    const nullable = (name: string) => String(form.get(name) ?? '').trim() || null;
    const request: UserProfileUpdate = {
      fullName: String(form.get('fullName') ?? '').trim(), email: nullable('email'), phoneNumber: nullable('phoneNumber'),
      avatarUrl: nullable('avatarUrl'), dateOfBirth: nullable('dateOfBirth'), gender: nullable('gender'),
      emergencyContact: nullable('emergencyContact'), address: nullable('address'),
      ...(profile.role === USER_ROLES.MEMBER ? {
        trainingGoal: nullable('trainingGoal'), trainingLevel: nullable('trainingLevel'),
      } : {}),
      ...(profile.role === USER_ROLES.COACH ? {
        coachSpecialties: nullable('coachSpecialties'), coachCertifications: nullable('coachCertifications'),
        coachExperienceYears: String(form.get('coachExperienceYears') ?? '').trim()
          ? Number(form.get('coachExperienceYears')) : null,
        coachBio: nullable('coachBio'),
      } : {}),
    };
    void runAction(() => membershipApi.updateMyProfile(request), 'Đã cập nhật hồ sơ cá nhân.');
  };

  const savePackage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError(null); setNotice(null);
    try {
      const request: PackageWrite = {
        id: packageForm.id.trim(), name: packageForm.name.trim(), tagline: packageForm.tagline.trim() || null,
        packageType: packageForm.packageType, monthlyPrice: packageForm.monthlyPrice === '' ? null : Number(packageForm.monthlyPrice),
        yearlyPrice: packageForm.yearlyPrice === '' ? null : Number(packageForm.yearlyPrice), description: packageForm.description.trim() || null,
        catalogJson: packageForm.catalogJson.trim() || null,
        features: packageForm.featuresText.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => ({
          text: line.startsWith('!') ? line.slice(1).trim() : line,
          isHighlighted: line.startsWith('!'),
        })),
        benefits: packageForm.benefitsText.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
          const [type, ...description] = line.split('|'); return { type: type.trim(), description: description.join('|').trim() };
        }),
        sportIds: packageForm.sportIds,
      };
      if (request.benefits.some((benefit) => !benefit.type || !benefit.description)) throw new Error('Benefit nhập theo định dạng Loại | Mô tả, mỗi dòng một benefit.');
      if (editingPackage) await membershipApi.updatePackage(editingPackage.id, request);
      else await membershipApi.createPackage(request);
      setNotice(editingPackage ? 'Đã cập nhật gói.' : 'Đã tạo gói mới.');
      setEditingPackage(null); setPackageForm(createEmptyPackageForm());
      await load();
    } catch (err) { setError(err instanceof Error ? err : 'Không lưu được gói tập.'); }
    finally { setSaving(false); }
  };

  const beginEdit = (pkg: PackageItem) => {
    setEditingPackage(pkg);
    setPackageForm({ id: pkg.id, name: pkg.name, tagline: pkg.tagline ?? '', packageType: pkg.packageType,
      monthlyPrice: pkg.monthlyPrice?.toString() ?? '', yearlyPrice: pkg.yearlyPrice?.toString() ?? '', description: pkg.description ?? '',
      featuresText: pkg.features.map((item) => `${item.isHighlighted ? '!' : ''}${item.text}`).join('\n'), benefitsText: pkg.benefits.map((item) => `${item.type} | ${item.description}`).join('\n'),
      sportIds: pkg.sportIds, catalogJson: pkg.catalogJson ?? '' });
  };

  const showPackageDetails = async (pkg: PackageItem) => {
    setError(null);
    if (isManager || !pkg.isActive) {
      setSelectedPackage(pkg);
      return;
    }
    setLoadingPackageId(pkg.id);
    try { setSelectedPackage(await membershipApi.getPackage(pkg.id)); }
    catch (err) { setError(err instanceof Error ? err : 'Không tải được chi tiết package.'); }
    finally { setLoadingPackageId(null); }
  };

  if (loading) return <LoadingScreen />;

  return <div className="space-y-6">
    <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <p className="text-[11px] font-extrabold tracking-[1.5px] text-emerald-600 uppercase">Hồ sơ & Gói tập</p>
      <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Hồ sơ và gói hội viên</h1>
      <p className="mt-1 text-sm text-slate-600">Quản lý hồ sơ của bạn, đăng ký/gia hạn/hủy subscription và quản trị danh mục package nếu có quyền quản lý.</p>
    </header>
    {error !== null && <ApiProblemAlert error={error} fallback="Không thể tải hoặc lưu dữ liệu." />}{notice && <AlertBanner variant="success" message={notice} />}

    {profile && profile.role === USER_ROLES.COACH && (
      <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 p-6 text-white shadow-lg">
        <div className="pointer-events-none absolute -top-12 -right-12 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-xl font-black text-emerald-300 ring-1 ring-emerald-400/30">
              {profile.avatarUrl ? (
                <img src={profile.avatarUrl} alt={profile.fullName} className="h-full w-full rounded-2xl object-cover" />
              ) : (
                profile.fullName.trim().slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  Huấn luyện viên
                </span>
                {profile.coachExperienceYears !== null && (
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-slate-200">
                    {profile.coachExperienceYears} năm kinh nghiệm
                  </span>
                )}
              </div>
              <h2 className="text-xl font-extrabold text-white">{profile.fullName}</h2>
              {profile.coachBio && <p className="max-w-2xl text-xs leading-relaxed text-slate-300">{profile.coachBio}</p>}
              {(profile.coachSpecialties || profile.coachCertifications) && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(profile.coachSpecialties ?? '').split(',').map((s) => s.trim()).filter(Boolean).map((spec) => (
                    <span key={spec} className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-slate-700">
                      {spec}
                    </span>
                  ))}
                  {(profile.coachCertifications ?? '').split(',').map((c) => c.trim()).filter(Boolean).map((cert) => (
                    <span key={cert} className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                      <Award className="h-3 w-3 text-emerald-400" />
                      {cert}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    )}

    {profile && <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Hồ sơ cá nhân</h2>
          <p className="text-xs text-slate-500">Mã định danh: {profile.memberCode ?? '—'}</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Đang hoạt động
        </span>
      </div>
      <form onSubmit={saveProfile} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-xs font-medium text-slate-600">Họ tên<input name="fullName" required defaultValue={profile.fullName} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Email *<input name="email" type="email" required defaultValue={profile.email ?? ''} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Số điện thoại<input name="phoneNumber" defaultValue={profile.phoneNumber ?? ''} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Ngày sinh<input name="dateOfBirth" type="date" max={today} defaultValue={profile.dateOfBirth?.slice(0, 10) ?? ''} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Giới tính<input name="gender" defaultValue={profile.gender ?? ''} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Ảnh đại diện URL<input name="avatarUrl" type="url" defaultValue={profile.avatarUrl ?? ''} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Liên hệ khẩn cấp<input name="emergencyContact" defaultValue={profile.emergencyContact ?? ''} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600 sm:col-span-2">Địa chỉ<input name="address" defaultValue={profile.address ?? ''} className={`${inputClass} mt-1`} /></label>
        {profile.role === USER_ROLES.MEMBER && <>
          <label className="text-xs font-medium text-slate-600">Mục tiêu tập luyện<input name="trainingGoal" defaultValue={profile.trainingGoal ?? ''} className={`${inputClass} mt-1`} /></label>
          <label className="text-xs font-medium text-slate-600">Trình độ<input name="trainingLevel" defaultValue={profile.trainingLevel ?? ''} className={`${inputClass} mt-1`} /></label>
        </>}
        {profile.role === USER_ROLES.COACH && <>
          <label className="text-xs font-medium text-slate-600">Chuyên môn<input name="coachSpecialties" defaultValue={profile.coachSpecialties ?? ''} className={`${inputClass} mt-1`} /></label>
          <label className="text-xs font-medium text-slate-600">Chứng chỉ<input name="coachCertifications" defaultValue={profile.coachCertifications ?? ''} className={`${inputClass} mt-1`} /></label>
          <label className="text-xs font-medium text-slate-600">Số năm kinh nghiệm<input name="coachExperienceYears" type="number" min="0" defaultValue={profile.coachExperienceYears ?? ''} className={`${inputClass} mt-1`} /></label>
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">Giới thiệu chuyên môn<textarea name="coachBio" rows={3} defaultValue={profile.coachBio ?? ''} className={`${inputClass} mt-1`} /></label>
        </>}
        <div className="flex items-end"><button disabled={saving} className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60">Lưu hồ sơ</button></div>
      </form>
    </section>}

    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4"><h2 className="text-lg font-bold text-slate-900">{isManager ? 'Danh mục package' : 'Gói đang mở bán'}</h2><p className="text-xs text-slate-500">{isManager ? 'Tạo và quản lý các gói tập đang mở bán hoặc tạm ngưng.' : 'Khám phá các gói tập phù hợp và đăng ký trực tuyến.'}</p></div>
      {packages.length === 0 ? <p className="text-sm text-slate-500">Chưa có gói đang mở bán.</p> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {packages.map((pkg) => <article key={pkg.id} className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-start justify-between gap-2"><div><h3 className="font-bold text-slate-900">{pkg.name}</h3><p className="font-mono text-xs text-slate-500">{pkg.id}</p></div><span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${pkg.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{pkg.isActive ? 'Đang mở bán' : 'Đã tạm ngưng'}</span></div>
          <p className="mt-2 text-sm text-slate-600">{pkg.description || pkg.tagline || 'Gói hội viên'}</p>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">{pkg.features.slice(0, 4).map((f) => <li key={f.id}>• {f.text}</li>)}</ul>
          <p className="mt-3 text-sm font-semibold text-slate-800">{pkg.monthlyPrice !== null ? `${pkg.monthlyPrice.toLocaleString('vi-VN')}₫/tháng` : ''}{pkg.monthlyPrice !== null && pkg.yearlyPrice !== null ? ' · ' : ''}{pkg.yearlyPrice !== null ? `${pkg.yearlyPrice.toLocaleString('vi-VN')}₫/năm` : ''}</p>
          <button type="button" disabled={loadingPackageId === pkg.id} onClick={() => void showPackageDetails(pkg)} className="mt-3 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{loadingPackageId === pkg.id ? 'Đang tải chi tiết...' : 'Xem chi tiết'}</button>
          {isManager && <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => beginEdit(pkg)} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">Sửa</button>{pkg.isActive ? <button disabled={saving} onClick={() => void runAction(() => membershipApi.suspendPackage(pkg.id), `Đã tạm ngưng package ${pkg.id}.`)} className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-800">Tạm ngưng</button> : <button disabled={saving} onClick={() => void runAction(() => membershipApi.reactivatePackage(pkg.id), `Đã kích hoạt lại package ${pkg.id}.`)} className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-800">Kích hoạt lại</button>}<button disabled={saving} onClick={() => { if (window.confirm(`Xóa package ${pkg.id}? Nếu package đã được đăng ký, Backend sẽ tự soft-disable; nếu chưa dùng, có thể xóa cứng.`)) void runAction(() => membershipApi.deletePackage(pkg.id), `Đã xử lý xóa package ${pkg.id}.`); }} className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700">Xóa / ngưng bán</button></div>}
          {isMember && <div className="mt-3 flex flex-wrap items-center gap-2"><select aria-label={`Chu kỳ thanh toán ${pkg.name}`} value={getPackageBillingPeriod(pkg)} onChange={(e) => setPackageBillingPeriods((current) => ({ ...current, [pkg.id]: e.target.value as 'monthly' | 'yearly' }))} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"><option value="monthly" disabled={pkg.monthlyPrice === null}>Theo tháng</option><option value="yearly" disabled={pkg.yearlyPrice === null}>Theo năm</option></select><select aria-label="Phương thức thanh toán" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"><option value="cash">Tiền mặt</option><option value="bank_transfer">Chuyển khoản</option></select><button disabled={saving || (pkg.monthlyPrice === null && pkg.yearlyPrice === null)} onClick={() => void runAction(() => membershipApi.subscribe(pkg.id, getPackageBillingPeriod(pkg), paymentMethod), `Đã gửi yêu cầu đăng ký gói ${pkg.name}.`)} className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Đăng ký</button></div>}
        </article>)}
      </div>}
    </section>

    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4"><h2 className="text-lg font-bold text-slate-900">Subscription của tôi</h2><p className="text-xs text-slate-500">Theo dõi gói hội viên, thời hạn và trạng thái thanh toán.</p></div>
      {subscriptions.length === 0 ? <p className="text-sm text-slate-500">Chưa có subscription.</p> : <div className="space-y-3">{subscriptions.map((sub) => {
        const status = sub.paymentStatus.toLowerCase();
        const canRenew = ['completed', 'expired'].includes(status);
        const canCancel = ['pending', 'completed', 'suspended'].includes(status) && sub.endDate.slice(0, 10) >= today;
        return <article key={sub.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
          <div><h3 className="font-semibold text-slate-900">{sub.packageName ?? sub.packageId ?? 'Gói đã lưu snapshot'}</h3><p className="mt-1 text-xs text-slate-600">{sub.paymentStatus} · {sub.startDate.slice(0, 10)} → {sub.endDate.slice(0, 10)} · {sub.totalAmount.toLocaleString('vi-VN')}₫</p><p className="text-xs text-slate-500">Auto renew: {sub.autoRenew ? 'Bật' : 'Tắt'} · {sub.billingPeriod ?? '—'}</p></div>
          <div className="flex flex-wrap gap-2">{canRenew && <><select aria-label="Chu kỳ gia hạn" value={renewalBillingPeriod} onChange={(e) => setRenewalBillingPeriod(e.target.value)} className="rounded-lg border px-2 py-1.5 text-xs"><option value="monthly">Theo tháng</option><option value="yearly">Theo năm</option></select><button disabled={saving} onClick={() => void runAction(() => membershipApi.renew(sub.id, renewalBillingPeriod, paymentMethod), 'Đã gửi yêu cầu gia hạn subscription.')} className="rounded-lg border border-teal-300 px-3 py-1.5 text-xs font-semibold text-teal-800">Gia hạn</button></>}
            {isManager && status === 'completed' && sub.isActive && <button disabled={saving} onClick={() => void runAction(() => membershipApi.suspendSubscription(sub.id), 'Đã tạm ngưng subscription.')} className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-800">Tạm ngưng</button>}
            {isManager && status === 'suspended' && sub.endDate.slice(0, 10) >= today && <button disabled={saving} onClick={() => void runAction(() => membershipApi.reactivateSubscription(sub.id), 'Đã kích hoạt lại subscription.')} className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-800">Kích hoạt lại</button>}
            {canCancel && !['cancelled', 'expired'].includes(status) && <button disabled={saving} onClick={() => { if (window.confirm('Bạn muốn hủy subscription này?')) void runAction(() => membershipApi.cancel(sub.id), 'Đã hủy subscription.'); }} className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700">Hủy</button>}
          </div>
        </article>;
      })}</div>}
    </section>

    {isManager && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4"><h2 className="text-lg font-bold text-slate-900">Quản trị danh mục package</h2><p className="text-xs text-slate-500">Tạo, chỉnh sửa, tạm ngưng hoặc mở bán lại các gói tập.</p></div>
      <form onSubmit={savePackage} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-xs font-medium text-slate-600">Mã package (duy nhất)<input required disabled={!!editingPackage} value={packageForm.id} onChange={(e) => setPackageForm({ ...packageForm, id: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Tên gói<input required value={packageForm.name} onChange={(e) => setPackageForm({ ...packageForm, name: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Loại gói<select value={packageForm.packageType} onChange={(e) => setPackageForm({ ...packageForm, packageType: e.target.value })} className={`${inputClass} mt-1`}><option value="single_sport">Một bộ môn</option><option value="multi_sport">Nhiều bộ môn</option><option value="all_access">Toàn quyền truy cập</option><option value="membership">Hội viên</option><option value="sport">Thể thao</option></select></label>
        <label className="text-xs font-medium text-slate-600">Giá tháng<input type="number" min="0" value={packageForm.monthlyPrice} onChange={(e) => setPackageForm({ ...packageForm, monthlyPrice: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Giá năm<input type="number" min="0" value={packageForm.yearlyPrice} onChange={(e) => setPackageForm({ ...packageForm, yearlyPrice: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Tagline<input value={packageForm.tagline} onChange={(e) => setPackageForm({ ...packageForm, tagline: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600 sm:col-span-2">Mô tả<input value={packageForm.description} onChange={(e) => setPackageForm({ ...packageForm, description: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <fieldset className="rounded-lg border border-slate-200 p-3 sm:col-span-2">
          <legend className="px-1 text-xs font-medium text-slate-600">Bộ môn áp dụng</legend>
          {sportsLoading ? <p className="text-sm text-slate-500">Đang tải danh sách bộ môn...</p> : sportsError ? <div className="flex items-center gap-3 text-sm text-rose-700"><span>{sportsError}</span><button type="button" onClick={() => { setSportsLoading(true); setSportsError(null); void membershipApi.getSports(true).then(setSports).catch((err: unknown) => setSportsError(err instanceof Error ? err.message : 'Không tải được danh sách bộ môn.')).finally(() => setSportsLoading(false)); }} className="font-semibold underline">Thử lại</button></div> : sports.length === 0 ? <p className="text-sm text-slate-500">Chưa có bộ môn.</p> : <div className="grid gap-2 sm:grid-cols-2">{sports.map((sport) => {
            const isSelected = packageForm.sportIds.includes(sport.id);
            return <label key={sport.id} className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={isSelected} disabled={!sport.isActive && !isSelected} onChange={(event) => setPackageForm((current) => ({ ...current, sportIds: event.target.checked ? [...new Set([...current.sportIds, sport.id])] : current.sportIds.filter((id) => id !== sport.id) }))} /><span>{sport.name}{sport.isActive ? '' : ' (ngừng hoạt động)'}</span></label>;
          })}</div>}
        </fieldset>
        <label className="text-xs font-medium text-slate-600">Features (mỗi dòng một mục; thêm ! đầu dòng để đánh dấu nổi bật)<textarea rows={3} value={packageForm.featuresText} onChange={(e) => setPackageForm({ ...packageForm, featuresText: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Benefits (mỗi dòng Loại | Mô tả)<textarea rows={3} value={packageForm.benefitsText} onChange={(e) => setPackageForm({ ...packageForm, benefitsText: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-medium text-slate-600">Catalog JSON (tùy chọn)<textarea rows={3} value={packageForm.catalogJson} onChange={(e) => setPackageForm({ ...packageForm, catalogJson: e.target.value })} className={`${inputClass} mt-1 font-mono`} /></label>
        <div className="flex items-end gap-2"><button disabled={saving} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60">{editingPackage ? 'Lưu package' : 'Tạo package'}</button>{editingPackage && <button type="button" onClick={() => { setEditingPackage(null); setPackageForm(createEmptyPackageForm()); }} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Hủy sửa</button>}</div>
      </form>
    </section>}
    {selectedPackage && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedPackage(null); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="package-detail-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3"><div><p className="text-xs text-slate-500">{selectedPackage.id} · {({ single_sport: 'Một bộ môn', multi_sport: 'Nhiều bộ môn', all_access: 'Toàn quyền truy cập', membership: 'Hội viên', sport: 'Thể thao' } as Record<string, string>)[selectedPackage.packageType] ?? selectedPackage.packageType}</p><h2 id="package-detail-title" className="mt-1 text-xl font-bold text-slate-900">{selectedPackage.name}</h2></div><button type="button" onClick={() => setSelectedPackage(null)} className="rounded-lg border px-3 py-1.5 text-sm">Đóng</button></div>
        {selectedPackage.tagline && <p className="mt-2 font-medium text-teal-800">{selectedPackage.tagline}</p>}
        {selectedPackage.description && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{selectedPackage.description}</p>}
        <p className="mt-3 text-sm font-semibold text-slate-900">{selectedPackage.monthlyPrice !== null ? `${selectedPackage.monthlyPrice.toLocaleString('vi-VN')}₫/tháng` : ''}{selectedPackage.monthlyPrice !== null && selectedPackage.yearlyPrice !== null ? ' · ' : ''}{selectedPackage.yearlyPrice !== null ? `${selectedPackage.yearlyPrice.toLocaleString('vi-VN')}₫/năm` : ''}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2"><div><h3 className="font-semibold text-slate-900">Quyền lợi / tính năng</h3>{selectedPackage.features.length ? <ul className="mt-2 space-y-1 text-sm text-slate-700">{selectedPackage.features.map((feature) => <li key={feature.id}>{feature.isHighlighted ? '★ ' : '• '}{feature.text}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Chưa có thông tin.</p>}</div><div><h3 className="font-semibold text-slate-900">Benefits</h3>{selectedPackage.benefits.length ? <ul className="mt-2 space-y-2 text-sm text-slate-700">{selectedPackage.benefits.map((benefit) => <li key={benefit.id}><strong>{benefit.type}:</strong> {benefit.description}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Chưa có thông tin.</p>}</div></div>
        {selectedPackage.sportIds.length > 0 && <p className="mt-4 text-xs text-slate-500">Bộ môn: {selectedPackage.sportIds.map((id) => sports.find((sport) => sport.id === id)?.name ?? 'Bộ môn không còn hoạt động').join(', ')}</p>}
      </section>
    </div>}
  </div>;
}
