import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Award,
  Calendar,
  Check,
  CreditCard,
  Dumbbell,
  Edit3,
  Eye,
  PauseCircle,
  PlayCircle,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import {
  AlertBanner,
  ApiProblemAlert,
  Button,
  EmptyState,
  ModalDialog,
  PageHeader,
  SectionCard,
  SkeletonCard,
  StatCard,
  StatusBadge,
  type StatusTone,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import {
  createVnPayQrSessionForSubscription,
  VnPayQrModal,
  type VnPayQrSession,
} from '@/features/payments';
import { ROLE_LABELS, USER_ROLES, type UserRole } from '@/lib/roles';
import { catalogApi } from '@/features/catalog/api/catalogApi';
import type { CatalogOptionsResponse } from '@/features/catalog/types/catalog';
import {
  membershipApi,
  type PackageItem,
  type PackageWrite,
  type SportItem,
  type SubscriptionItem,
  type SubscriptionUpgradeQuote,
  type UserProfile,
  type UserProfileUpdate,
} from '../api/membershipApi';
import {
  createEmptyPackageForm,
  PackageFormModal,
  type PackageFormState,
} from '../components/PackageFormModal';

type TabKey = 'packages' | 'subscriptions' | 'profile';

const PACKAGE_TYPE_LABELS: Record<string, string> = {
  single_sport: 'Một bộ môn',
  multi_sport: 'Nhiều bộ môn',
  all_access: 'Toàn quyền truy cập',
  membership: 'Hội viên',
  sport: 'Thể thao',
};

const SUBSCRIPTION_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  completed: { label: 'Đã thanh toán', tone: 'lime' },
  pending: { label: 'Chờ thanh toán', tone: 'amber' },
  upgraded: { label: 'Đã nâng cấp', tone: 'sky' },
  suspended: { label: 'Đang tạm ngưng', tone: 'sky' },
  cancelled: { label: 'Đã hủy', tone: 'rose' },
  expired: { label: 'Hết hạn', tone: 'slate' },
};

const today = new Date().toISOString().slice(0, 10);

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function MembershipsModulePage() {
  const { role } = useAuth();
  const isManager = role === USER_ROLES.CENTER_MANAGER;
  const isCoach = role === USER_ROLES.COACH;
  const isMember = role === USER_ROLES.MEMBER;

  const [activeTab, setActiveTab] = useState<TabKey>(() => (isCoach ? 'profile' : 'packages'));
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [sports, setSports] = useState<SportItem[]>([]);
  const [sportsLoading, setSportsLoading] = useState(true);
  const [sportsError, setSportsError] = useState<string | null>(null);
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [catalogOptions, setCatalogOptions] = useState<CatalogOptionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [packageBillingPeriods, setPackageBillingPeriods] = useState<
    Record<string, 'monthly' | 'yearly'>
  >({});
  const [renewalBillingPeriod, setRenewalBillingPeriod] = useState('monthly');
  const [renewalQuantity, setRenewalQuantity] = useState(1);
  const [showPastSubscriptions, setShowPastSubscriptions] = useState(false);
  const [packageQuantities, setPackageQuantities] = useState<Record<string, number>>({});
  const [upgradeTargets, setUpgradeTargets] = useState<Record<string, string>>({});
  const [upgradeBillingPeriods, setUpgradeBillingPeriods] = useState<Record<string, 'monthly' | 'yearly'>>({});
  const [upgradeQuantities, setUpgradeQuantities] = useState<Record<string, number>>({});
  const [upgradeQuotes, setUpgradeQuotes] = useState<Record<string, SubscriptionUpgradeQuote>>({});
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [vnpaySession, setVnpaySession] = useState<VnPayQrSession | null>(null);
  const [payingSubId, setPayingSubId] = useState<string | null>(null);

  const [packageModalOpen, setPackageModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<PackageItem | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<PackageItem | null>(null);
  const [loadingPackageId, setLoadingPackageId] = useState<string | null>(null);
  const [packageForm, setPackageForm] = useState<PackageFormState>(createEmptyPackageForm);

  const loadSports = useCallback(() => {
    setSportsLoading(true);
    setSportsError(null);
    membershipApi
      .getSports(isManager)
      .then((items) => {
        setSports(items);
        setSportsError(null);
      })
      .catch((err: unknown) =>
        setSportsError(err instanceof Error ? err.message : 'Không tải được danh sách bộ môn.'),
      )
      .finally(() => setSportsLoading(false));
  }, [isManager]);

  useEffect(() => {
    loadSports();
  }, [loadSports]);

  useEffect(() => {
    void catalogApi.getCatalogOptions().then(setCatalogOptions).catch(() => setCatalogOptions(null));
  }, []);

  const quotePackage = (pkg: PackageItem, period: 'monthly' | 'yearly', quantity: number) => {
    const unit = period === 'monthly' ? pkg.monthlyPrice : pkg.yearlyPrice;
    const discountPct = period === 'monthly' ? (quantity >= 6 ? 10 : quantity >= 3 ? 5 : 0) : 0;
    const gross = (unit ?? 0) * quantity;
    return { gross, discountPct, total: Math.round(gross * (1 - discountPct / 100)) };
  };

  const getPackageBillingPeriod = (pkg: PackageItem): 'monthly' | 'yearly' => {
    const selected = packageBillingPeriods[pkg.id];
    if (selected === 'monthly' && pkg.monthlyPrice !== null) return 'monthly';
    if (selected === 'yearly' && pkg.yearlyPrice !== null) return 'yearly';
    if (pkg.monthlyPrice !== null) return 'monthly';
    return 'yearly';
  };

  const getPackageQuantity = (pkg: PackageItem) =>
    Math.min(packageQuantities[pkg.id] ?? 1, getPackageBillingPeriod(pkg) === 'yearly' ? 3 : 6);

  const getUpgradeBillingPeriod = (subscriptionId: string, pkg: PackageItem): 'monthly' | 'yearly' => {
    const selected = upgradeBillingPeriods[subscriptionId];
    if (selected === 'monthly' && pkg.monthlyPrice !== null) return 'monthly';
    if (selected === 'yearly' && pkg.yearlyPrice !== null) return 'yearly';
    return pkg.monthlyPrice !== null ? 'monthly' : 'yearly';
  };

  const getUpgradeQuantity = (subscriptionId: string, pkg: PackageItem) => {
    const maximum = getUpgradeBillingPeriod(subscriptionId, pkg) === 'yearly' ? 3 : 6;
    return Math.min(Math.max(upgradeQuantities[subscriptionId] ?? 1, 1), maximum);
  };

  const load = useCallback(async () => {
    setError(null);
    try {
      const [me, mySubscriptions, packageList] = await Promise.all([
        membershipApi.getMyProfile(),
        membershipApi.getMySubscriptions(),
        isManager ? membershipApi.getPackagesForManagement() : membershipApi.getPackages(),
      ]);
      setProfile(me);
      setSubscriptions(mySubscriptions);
      setPackages(packageList);
    } catch (err) {
      setError(err instanceof Error ? err : 'Không tải được dữ liệu hội viên.');
    } finally {
      setLoading(false);
    }
  }, [isManager]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (action: () => Promise<unknown>, successMessage: string) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(successMessage);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : 'Thao tác không thành công.');
    } finally {
      setSaving(false);
    }
  };

  const handlePaySubscriptionWithVnPay = async (subscriptionId: string) => {
    setPayingSubId(subscriptionId);
    setError(null);
    try {
      const session = await createVnPayQrSessionForSubscription(subscriptionId);
      setVnpaySession(session);
    } catch (err) {
      setError(err instanceof Error ? err : 'Không tạo được mã QR thanh toán VNPay.');
    } finally {
      setPayingSubId(null);
    }
  };

  const handleMemberSubscribe = async (pkg: PackageItem) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const created = await membershipApi.subscribe(
        pkg.id,
        getPackageBillingPeriod(pkg),
        paymentMethod,
        getPackageQuantity(pkg),
      );
      await load();
      setActiveTab('subscriptions');
      setNotice(
        `Đã đăng ký gói ${pkg.name}. Bạn có thể quét mã VNPay QR để kích hoạt gói ngay lập tức.`,
      );
      if (paymentMethod === 'bank_transfer' && created.paymentStatus.toLowerCase() === 'pending') {
        await handlePaySubscriptionWithVnPay(created.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err : 'Không đăng ký được gói tập.');
    } finally {
      setSaving(false);
    }
  };

  const previewMemberUpgrade = async (subscription: SubscriptionItem) => {
    const targetId = upgradeTargets[subscription.id];
    const target = activePackages.find((pkg) => pkg.id === targetId);
    if (!target) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const period = getUpgradeBillingPeriod(subscription.id, target);
      const quantity = getUpgradeQuantity(subscription.id, target);
      const quote = await membershipApi.previewUpgrade(subscription.id, target.id, period, paymentMethod, quantity);
      setUpgradeQuotes((quotes) => ({ ...quotes, [subscription.id]: quote }));
    } catch (err) {
      setError(err instanceof Error ? err : 'Không tính được giá nâng cấp.');
    } finally {
      setSaving(false);
    }
  };

  const handleMemberUpgrade = async (subscription: SubscriptionItem) => {
    const targetId = upgradeTargets[subscription.id];
    const target = activePackages.find((pkg) => pkg.id === targetId);
    const quote = upgradeQuotes[subscription.id];
    if (!target || !quote || quote.packageId !== target.id) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const upgraded = await membershipApi.upgrade(subscription.id, target.id, quote.billingPeriod, paymentMethod, quote.quantity);
      setNotice(`Đã tạo yêu cầu nâng cấp ${target.name}. Số tiền cần thanh toán sau khi khấu trừ: ${upgraded.totalAmount.toLocaleString('vi-VN')}₫. Gói hiện tại vẫn giữ nguyên đến khi thanh toán thành công.`);
      setUpgradeQuotes((quotes) => { const next = { ...quotes }; delete next[subscription.id]; return next; });
      await load();
      if (paymentMethod === 'bank_transfer' && upgraded.paymentStatus.toLowerCase() === 'pending') {
        await handlePaySubscriptionWithVnPay(upgraded.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err : 'Không tạo được yêu cầu nâng cấp.');
    } finally {
      setSaving(false);
    }
  };

  const saveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!profile) return;
    const form = new FormData(event.currentTarget);
    const nullable = (name: string) => String(form.get(name) ?? '').trim() || null;
    const request: UserProfileUpdate = {
      fullName: String(form.get('fullName') ?? '').trim(),
      email: nullable('email'),
      phoneNumber: nullable('phoneNumber'),
      dateOfBirth: nullable('dateOfBirth'),
      gender: nullable('gender'),
      emergencyContact: nullable('emergencyContact'),
      address: nullable('address'),
      ...(profile.role === USER_ROLES.MEMBER
        ? {
            trainingGoal: nullable('trainingGoal'),
            trainingLevel: nullable('trainingLevel'),
          }
        : {}),
      ...(profile.role === USER_ROLES.COACH
        ? {
            coachSpecialties: nullable('coachSpecialties'),
            coachCertifications: nullable('coachCertifications'),
            coachExperienceYears: String(form.get('coachExperienceYears') ?? '').trim()
              ? Number(form.get('coachExperienceYears'))
              : null,
            coachBio: nullable('coachBio'),
          }
        : {}),
    };
    void runAction(() => membershipApi.updateMyProfile(request), 'Đã cập nhật hồ sơ cá nhân.');
  };

  const savePackage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const request: PackageWrite = {
        id: packageForm.id.trim(),
        name: packageForm.name.trim(),
        tagline: packageForm.tagline.trim() || null,
        packageType: packageForm.packageType,
        monthlyPrice: packageForm.monthlyPrice === '' ? null : Number(packageForm.monthlyPrice),
        yearlyPrice: packageForm.yearlyPrice === '' ? null : Number(packageForm.yearlyPrice),
        description: packageForm.description.trim() || null,
        catalogJson: packageForm.catalogJson.trim() || null,
        tierRank: packageForm.tierRank,
        facilityScope: packageForm.facilityScope,
        classDiscountPct: packageForm.classDiscountPct,
        features: packageForm.featuresText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => ({
            text: line.startsWith('!') ? line.slice(1).trim() : line,
            isHighlighted: line.startsWith('!'),
          })),
        benefits: packageForm.benefitsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const [type, ...description] = line.split('|');
            return { type: type.trim(), description: description.join('|').trim() };
          }),
        sportIds: packageForm.sportIds,
      };
      if (request.benefits.some((benefit) => !benefit.type || !benefit.description)) {
        throw new Error('Benefit nhập theo định dạng Loại | Mô tả, mỗi dòng một benefit.');
      }
      if (editingPackage) await membershipApi.updatePackage(editingPackage.id, request);
      else await membershipApi.createPackage(request);
      setNotice(editingPackage ? 'Đã cập nhật gói.' : 'Đã tạo gói mới.');
      setEditingPackage(null);
      setPackageForm(createEmptyPackageForm());
      setPackageModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : 'Không lưu được gói tập.');
    } finally {
      setSaving(false);
    }
  };

  const openCreatePackage = () => {
    setEditingPackage(null);
    setPackageForm(createEmptyPackageForm());
    setPackageModalOpen(true);
  };

  const beginEdit = (pkg: PackageItem) => {
    setEditingPackage(pkg);
    setPackageForm({
      id: pkg.id,
      name: pkg.name,
      tagline: pkg.tagline ?? '',
      packageType: pkg.packageType,
      monthlyPrice: pkg.monthlyPrice?.toString() ?? '',
      yearlyPrice: pkg.yearlyPrice?.toString() ?? '',
      description: pkg.description ?? '',
      featuresText: pkg.features
        .map((item) => `${item.isHighlighted ? '!' : ''}${item.text}`)
        .join('\n'),
      benefitsText: pkg.benefits.map((item) => `${item.type} | ${item.description}`).join('\n'),
      sportIds: pkg.sportIds,
      catalogJson: pkg.catalogJson ?? '',
      tierRank: pkg.tierRank,
      facilityScope: pkg.facilityScope,
      classDiscountPct: pkg.classDiscountPct,
    });
    setPackageModalOpen(true);
  };

  const showPackageDetails = async (pkg: PackageItem) => {
    setError(null);
    if (isManager || !pkg.isActive) {
      setSelectedPackage(pkg);
      return;
    }
    setLoadingPackageId(pkg.id);
    try {
      setSelectedPackage(await membershipApi.getPackage(pkg.id));
    } catch (err) {
      setError(err instanceof Error ? err : 'Không tải được chi tiết gói tập.');
    } finally {
      setLoadingPackageId(null);
    }
  };

  const activePackages = packages.filter((p) => p.isActive);
  const activePackagesCount = activePackages.length;
  const featuredPackageId =
    activePackages.find((p) => p.packageType === 'all_access')?.id ??
    activePackages.find((p) => {
      const lower = p.name.toLowerCase();
      return (
        lower.includes('premium') ||
        lower.includes('all-access') ||
        lower.includes('toàn diện')
      );
    })?.id ??
    activePackages[Math.floor(activePackages.length / 2)]?.id ??
    null;
  const memberPackagesGridClass =
    packages.length === 1
      ? 'mx-auto grid max-w-md grid-cols-1 gap-6'
      : packages.length === 2
        ? 'mx-auto grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2'
        : 'grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3';
  const staffPackagesGridClass =
    packages.length === 1
      ? 'mx-auto grid max-w-md grid-cols-1 gap-5'
      : packages.length === 2
        ? 'mx-auto grid max-w-4xl grid-cols-1 gap-5 md:grid-cols-2'
        : 'grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3';
  const activeSubs = subscriptions.filter(
    (s) => s.isActive && s.paymentStatus.toLowerCase() === 'completed',
  );
  const activeSubsCount = activeSubs.length;
  const primaryActiveSub = activeSubs[0] ?? null;
  const pendingSub =
    subscriptions.find((s) => s.paymentStatus.toLowerCase() === 'pending') ?? null;
  const isCurrentSubscription = (s: SubscriptionItem) => {
    const st = s.paymentStatus.toLowerCase();
    if (st === 'completed' && s.isActive) return true;
    if (st === 'pending') return true;
    if (st === 'suspended' && s.endDate.slice(0, 10) >= today) return true;
    return false;
  };
  const currentSubscriptions = [...subscriptions.filter(isCurrentSubscription)].sort((a, b) => {
    const rank = (s: SubscriptionItem) => {
      const st = s.paymentStatus.toLowerCase();
      if (st === 'completed' && s.isActive) return 0;
      if (st === 'pending') return 1;
      return 2;
    };
    return rank(a) - rank(b);
  });
  const pastSubscriptions = subscriptions.filter((s) => !isCurrentSubscription(s));
  const primaryActivePackage = primaryActiveSub
    ? (packages.find((p) => p.id === primaryActiveSub.packageId) ?? null)
    : null;
  const upgradeCandidateIds = new Set(
    primaryActivePackage
      ? activePackages.filter((pkg) => pkg.tierRank > primaryActivePackage.tierRank).map((p) => p.id)
      : [],
  );
  const activeSportsCount = sports.filter((s) => s.isActive).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isMember ? 'Hội viên SmartGym · Gói tập' : 'Quản lý Hội viên & Gói tập'}
        title={isMember ? 'Gói hội viên & Thẻ tập' : 'Hồ sơ và gói hội viên'}
        description={
          isMember
            ? 'Khám phá gói tập phù hợp mục tiêu, quản lý thẻ hội viên đang hiệu lực và cập nhật hồ sơ cá nhân.'
            : 'Quản lý hồ sơ cá nhân, khám phá và đăng ký gói tập, theo dõi gia hạn hoặc quản trị danh mục gói tập.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void load()}
              disabled={loading || saving}
            >
              Làm mới
            </Button>
            {isManager ? (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={openCreatePackage}
              >
                Tạo gói mới
              </Button>
            ) : null}
          </div>
        }
      />

      {error !== null ? (
        <ApiProblemAlert error={error} fallback="Không thể tải hoặc lưu dữ liệu." />
      ) : null}
      {notice ? <AlertBanner variant="success" message={notice} /> : null}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      ) : (
        <>
          {isMember && primaryActiveSub ? (
            <section
              aria-label="Thẻ hội viên đang hiệu lực"
              className="relative overflow-hidden rounded-[2px] border-2 border-[#0A0806] bg-[#0A0806] p-6 text-white"
            >
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-1.5 bg-[#D6FF68]"
              />
              <div className="flex flex-col justify-between gap-5 pl-2 lg:flex-row lg:items-center">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#D6FF68] px-2.5 py-0.5 text-[11px] font-extrabold tracking-[0.14em] text-[#0A0806] uppercase">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Member Pass · Đang hoạt động
                    </span>
                    {profile?.memberCode ? (
                      <span className="rounded-[2px] border border-white/20 bg-[#171411] px-2.5 py-0.5 font-mono text-xs font-bold tracking-wider text-[#D6FF68]">
                        {profile.memberCode}
                      </span>
                    ) : null}
                  </div>
                  <h2 className="font-display text-2xl font-extrabold tracking-tight text-white uppercase sm:text-3xl">
                    {primaryActiveSub.packageName ?? primaryActiveSub.packageId ?? 'Gói hội viên'}
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-white/75">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-[#D6FF68]" aria-hidden="true" />
                      Hiệu lực: {primaryActiveSub.startDate.slice(0, 10)} →{' '}
                      {primaryActiveSub.endDate.slice(0, 10)}
                    </span>
                    <span>
                      Chu kỳ:{' '}
                      <strong className="text-white">
                        {primaryActiveSub.billingPeriod === 'yearly'
                          ? 'Hàng năm'
                          : primaryActiveSub.billingPeriod === 'monthly'
                            ? 'Hàng tháng'
                            : (primaryActiveSub.billingPeriod ?? '—')}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="text-left lg:text-right">
                    <p className="text-[10px] font-bold tracking-[0.16em] text-white/60 uppercase">
                      Giá trị gói
                    </p>
                    <p className="font-display text-3xl font-extrabold text-[#D6FF68] tabular-nums">
                      {primaryActiveSub.totalAmount.toLocaleString('vi-VN')}₫
                    </p>
                  </div>
                  {activeTab !== 'subscriptions' ? (
                    <button
                      type="button"
                      onClick={() => setActiveTab('subscriptions')}
                      className="inline-flex h-10 items-center justify-center rounded-[2px] bg-[#D6FF68] px-4 text-xs font-extrabold tracking-wider text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248]"
                    >
                      Quản lý thẻ tập
                    </button>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}

          {!isCoach ? (
          <div className={`grid gap-4 sm:grid-cols-2 ${isMember ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
            <StatCard
              label={isManager ? 'Gói đang mở bán' : 'Gói khả dụng'}
              value={activePackagesCount}
              hint={`Tổng ${packages.length} gói trong danh mục`}
              icon={Award}
              accent="lime"
            />
            {isMember ? (
              <StatCard
                label="Gói tập hiệu lực"
                value={activeSubsCount}
                hint={`Tổng ${subscriptions.length} lượt đăng ký`}
                icon={CreditCard}
                accent="sky"
              />
            ) : null}
            <StatCard
              label="Bộ môn hoạt động"
              value={activeSportsCount}
              hint="Đa dạng bộ môn trong trung tâm"
              icon={Dumbbell}
              accent="orange"
            />
            <StatCard
              label={isMember ? 'Mã hội viên' : 'Mã nhân sự'}
              value={profile?.memberCode ?? '—'}
              hint={profile ? (ROLE_LABELS[profile.role as UserRole] ?? profile.role) : 'Tài khoản'}
              icon={UserIcon}
              accent="slate"
            />
          </div>
          ) : null}

          {!isCoach ? (
          <div
            role="tablist"
            aria-label="Phân mục hội viên"
            className="inline-flex flex-wrap gap-1 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-1"
          >
            {[
              {
                key: 'packages' as const,
                label: isManager ? 'Danh mục gói tập' : 'Gói đang mở bán',
                count: packages.length,
              },
              ...(isMember
                ? [
                    {
                      key: 'subscriptions' as const,
                      label: 'Gói tập của tôi',
                      count: currentSubscriptions.length,
                    },
                  ]
                : []),
              { key: 'profile' as const, label: 'Hồ sơ cá nhân' },
            ].map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.key)}
                  className={
                    active
                      ? 'inline-flex items-center gap-2 rounded-[var(--scms-radius-btn)] bg-[var(--scms-accent)] px-3.5 py-2 text-xs font-bold text-[var(--scms-accent-ink)] shadow-xs transition-colors'
                      : 'inline-flex items-center gap-2 rounded-[var(--scms-radius-btn)] px-3.5 py-2 text-xs font-medium text-[var(--scms-text-secondary)] transition-colors hover:bg-[var(--scms-surface)] hover:text-[var(--scms-text)]'
                  }
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        active
                          ? 'bg-black/15 text-[var(--scms-accent-ink)]'
                          : 'border border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text-muted)]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          ) : null}

          {activeTab === 'packages' ? (
            <SectionCard
              title={isManager ? 'Danh mục gói tập' : 'Các gói tập đang mở bán'}
              subtitle={
                isManager
                  ? 'Tạo mới, chỉnh sửa, tạm ngưng hoặc mở bán lại các gói tập của trung tâm.'
                  : 'Chọn gói tập phù hợp với mục tiêu rèn luyện và đăng ký trực tuyến.'
              }
              actions={
                isMember ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--scms-text-muted)]">
                      Thanh toán:
                    </span>
                    <select
                      aria-label="Phương thức thanh toán mặc định"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="scms-select w-auto py-1.5 text-xs"
                    >
                      <option value="bank_transfer">VNPay QR / Chuyển khoản</option>
                      <option value="cash">Tiền mặt tại quầy</option>
                    </select>
                  </div>
                ) : undefined
              }
            >
              {packages.length === 0 ? (
                <EmptyState
                  icon={Award}
                  title="Chưa có gói tập nào"
                  description={
                    isManager
                      ? 'Hãy tạo gói hội viên đầu tiên để mở bán cho khách hàng.'
                      : 'Hiện chưa có gói tập nào đang mở bán. Vui lòng quay lại sau.'
                  }
                  action={
                    isManager ? (
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<Plus className="h-4 w-4" />}
                        onClick={openCreatePackage}
                      >
                        Tạo gói đầu tiên
                      </Button>
                    ) : undefined
                  }
                />
              ) : isMember ? (
                /* Gymaxx Editorial Pricing Grid for Members (dynamic columns, strictly 1 featured card) */
                <div className={memberPackagesGridClass}>
                  {packages.map((pkg) => {
                    const billing = getPackageBillingPeriod(pkg);
                    const displayedPrice =
                      billing === 'yearly' ? pkg.yearlyPrice : pkg.monthlyPrice;
                    const isFeatured = featuredPackageId !== null && pkg.id === featuredPackageId;

                    if (isFeatured) {
                      return (
                        <article
                          key={pkg.id}
                          className="relative flex flex-col justify-between rounded-[2px] border-2 border-[#0A0806] bg-[#0A0806] p-6 text-white shadow-md transition-transform duration-150 hover:-translate-y-0.5"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#D6FF68] px-2.5 py-0.5 text-[10px] font-extrabold tracking-[0.14em] text-[#0A0806] uppercase">
                                <Sparkles className="h-3 w-3" aria-hidden="true" />
                                Phổ biến nhất
                              </span>
                              <span className="shrink-0 font-mono text-[11px] whitespace-nowrap text-white/55">
                                #{pkg.id}
                              </span>
                            </div>

                            <p className="mt-4 text-[11px] font-bold tracking-[0.14em] text-[#D6FF68] uppercase">
                              {PACKAGE_TYPE_LABELS[pkg.packageType] ?? pkg.packageType}
                            </p>
                            <h3 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-white uppercase">
                              {pkg.name}
                            </h3>
                            <p className="mt-2 text-sm leading-relaxed text-white/75">
                              {pkg.tagline ||
                                pkg.description ||
                                'Gói hội viên toàn diện tại SmartGym.'}
                            </p>

                            <div className="mt-5 rounded-[2px] border border-white/15 bg-[#171411] p-4">
                              <div className="flex items-baseline justify-between gap-2">
                                <div>
                                  {displayedPrice !== null ? (
                                    <div className="flex items-baseline gap-1.5">
                                      <span className="font-display text-4xl font-extrabold tracking-tight text-white tabular-nums">
                                        {displayedPrice.toLocaleString('vi-VN')}₫
                                      </span>
                                      <span className="text-xs font-medium text-white/70">
                                        /{billing === 'yearly' ? 'năm' : 'tháng'}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-sm font-semibold text-white/70">
                                      Liên hệ báo giá
                                    </span>
                                  )}
                                </div>

                                {pkg.monthlyPrice !== null && pkg.yearlyPrice !== null ? (
                                  <div className="inline-flex rounded-[2px] border border-white/20 bg-black/40 p-0.5 text-[11px] font-bold">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPackageBillingPeriods((cur) => ({
                                          ...cur,
                                          [pkg.id]: 'monthly',
                                        }))
                                      }
                                      className={`rounded-[2px] px-2 py-1 transition-colors ${
                                        billing === 'monthly'
                                          ? 'bg-[#D6FF68] text-[#0A0806]'
                                          : 'text-white/70 hover:text-white'
                                      }`}
                                    >
                                      Tháng
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPackageBillingPeriods((cur) => ({
                                          ...cur,
                                          [pkg.id]: 'yearly',
                                        }));
                                        setPackageQuantities((cur) => ({
                                          ...cur,
                                          [pkg.id]: Math.min(cur[pkg.id] ?? 1, 3),
                                        }));
                                      }}
                                      className={`rounded-[2px] px-2 py-1 transition-colors ${
                                        billing === 'yearly'
                                          ? 'bg-[#D6FF68] text-[#0A0806]'
                                          : 'text-white/70 hover:text-white'
                                      }`}
                                    >
                                      Năm
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            </div>

                            {(() => {
                              const qty = getPackageQuantity(pkg);
                              const quote = quotePackage(pkg, billing, qty);
                              const discountAmount = quote.gross - quote.total;
                              const maxQty = billing === 'yearly' ? 3 : 6;
                              return (
                                <div className="mt-3 space-y-2 rounded-[2px] border border-white/15 bg-black/20 p-3">
                                  <div className="flex items-center justify-between gap-2">
                                    <label
                                      htmlFor={`quantity-${pkg.id}`}
                                      className="text-xs font-semibold text-white/80"
                                    >
                                      Số lượng chu kỳ
                                    </label>
                                    <select
                                      id={`quantity-${pkg.id}`}
                                      value={qty}
                                      onChange={(event) =>
                                        setPackageQuantities((values) => ({
                                          ...values,
                                          [pkg.id]: Number(event.target.value) || 1,
                                        }))
                                      }
                                      className="h-8 rounded-[2px] border border-white/25 bg-[#171411] px-2 text-xs font-semibold text-white focus:border-[#D6FF68] focus:outline-none"
                                    >
                                      {Array.from({ length: maxQty }, (_, idx) => {
                                        const n = idx + 1;
                                        const pct =
                                          billing === 'monthly'
                                            ? n >= 6
                                              ? 10
                                              : n >= 3
                                                ? 5
                                                : 0
                                            : 0;
                                        return (
                                          <option key={n} value={n} className="bg-[#0A0806] text-white">
                                            {n} {billing === 'yearly' ? 'năm' : 'tháng'}
                                            {pct > 0 ? ` (−${pct}%)` : ''}
                                          </option>
                                        );
                                      })}
                                    </select>
                                  </div>
                                  {qty > 1 ? (
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs">
                                      <span className="text-white/70">
                                        {quote.discountPct > 0
                                          ? `Ưu đãi −${quote.discountPct}% (−${discountAmount.toLocaleString('vi-VN')}₫)`
                                          : `Tổng ${qty} ${billing === 'yearly' ? 'năm' : 'tháng'}`}
                                      </span>
                                      <span className="flex items-baseline gap-1.5 tabular-nums">
                                        {quote.discountPct > 0 ? (
                                          <span className="text-[11px] text-white/45 line-through">
                                            {quote.gross.toLocaleString('vi-VN')}₫
                                          </span>
                                        ) : null}
                                        <span className="font-extrabold text-[#D6FF68]">
                                          {quote.total.toLocaleString('vi-VN')}₫
                                        </span>
                                      </span>
                                    </div>
                                  ) : null}
                                </div>
                              );
                            })()}

                            {pkg.features.length > 0 ? (
                              <ul className="mt-5 space-y-2.5 text-xs text-white/85">
                                {pkg.features.slice(0, 5).map((f) => (
                                  <li key={f.id} className="flex items-start gap-2.5">
                                    {f.isHighlighted ? (
                                      <Sparkles
                                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D6FF68]"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <Check
                                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D6FF68]"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span className={f.isHighlighted ? 'font-bold text-white' : ''}>
                                      {f.text}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </div>

                          <div className="mt-6 space-y-2.5 border-t border-white/15 pt-5">
                            {pendingSub ? (
                              <button
                                type="button"
                                onClick={() => setActiveTab('subscriptions')}
                                className="inline-flex h-11 w-full items-center justify-center rounded-[2px] border border-[#D6FF68] bg-transparent px-4 text-xs font-extrabold tracking-[0.08em] text-[#D6FF68] uppercase transition-colors hover:bg-[#D6FF68] hover:text-[#0A0806]"
                              >
                                Đang có đơn chờ thanh toán · Xem ngay
                              </button>
                            ) : primaryActiveSub ? (
                              pkg.id === primaryActiveSub.packageId ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('subscriptions')}
                                  className="inline-flex h-11 w-full items-center justify-center rounded-[2px] bg-[#D6FF68] px-4 text-xs font-extrabold tracking-[0.1em] text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248]"
                                >
                                  Đang sử dụng · Gia hạn
                                </button>
                              ) : upgradeCandidateIds.has(pkg.id) ? (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => {
                                    setUpgradeTargets((cur) => ({ ...cur, [primaryActiveSub.id]: pkg.id }));
                                    setActiveTab('subscriptions');
                                  }}
                                  className="inline-flex h-11 w-full items-center justify-center rounded-[2px] bg-[#D6FF68] px-4 text-xs font-extrabold tracking-[0.1em] text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] disabled:cursor-not-allowed disabled:opacity-55"
                                >
                                  Nâng cấp lên gói này
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex h-11 w-full cursor-not-allowed items-center justify-center rounded-[2px] border border-white/20 bg-white/10 px-4 text-xs font-bold text-white/60 uppercase"
                                >
                                  Đang dùng gói hạng cao hơn
                                </button>
                              )
                            ) : (
                              <button
                                type="button"
                                disabled={
                                  saving || (pkg.monthlyPrice === null && pkg.yearlyPrice === null)
                                }
                                onClick={() => void handleMemberSubscribe(pkg)}
                                className="inline-flex h-11 w-full items-center justify-center rounded-[2px] bg-[#D6FF68] px-4 text-xs font-extrabold tracking-[0.1em] text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] disabled:cursor-not-allowed disabled:opacity-55"
                              >
                                {saving ? 'Đang xử lý...' : 'Đăng ký ngay'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={loadingPackageId === pkg.id}
                              onClick={() => void showPackageDetails(pkg)}
                              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[2px] border border-white/25 bg-transparent px-3 text-xs font-bold text-white transition-colors hover:border-[#D6FF68] hover:text-[#D6FF68] disabled:opacity-55"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              {loadingPackageId === pkg.id ? 'Đang tải...' : 'Xem chi tiết gói'}
                            </button>
                          </div>
                        </article>
                      );
                    }

                    return (
                      <article
                        key={pkg.id}
                        className="relative flex flex-col justify-between rounded-[2px] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-6 text-[var(--scms-text)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#0A0806]"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              title={PACKAGE_TYPE_LABELS[pkg.packageType] ?? pkg.packageType}
                              className="min-w-0 truncate text-[11px] font-bold tracking-[0.14em] text-[var(--scms-accent-text)] uppercase"
                            >
                              {PACKAGE_TYPE_LABELS[pkg.packageType] ?? pkg.packageType}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] whitespace-nowrap text-[var(--scms-text-muted)]">
                              #{pkg.id}
                            </span>
                          </div>

                          <h3 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0A0806] uppercase">
                            {pkg.name}
                          </h3>
                          <p className="mt-2 text-sm leading-relaxed text-[var(--scms-text-secondary)]">
                            {pkg.tagline || pkg.description || 'Gói hội viên tiêu chuẩn tại SmartGym.'}
                          </p>

                          <div className="mt-5 rounded-[2px] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
                            <div className="flex items-baseline justify-between gap-2">
                              <div>
                                {displayedPrice !== null ? (
                                  <div className="flex items-baseline gap-1.5">
                                    <span className="font-display text-4xl font-extrabold tracking-tight text-[#0A0806] tabular-nums">
                                      {displayedPrice.toLocaleString('vi-VN')}₫
                                    </span>
                                    <span className="text-xs font-medium text-[var(--scms-text-muted)]">
                                      /{billing === 'yearly' ? 'năm' : 'tháng'}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-sm font-semibold text-[var(--scms-text-muted)]">
                                    Liên hệ báo giá
                                  </span>
                                )}
                              </div>

                              {pkg.monthlyPrice !== null && pkg.yearlyPrice !== null ? (
                                <div className="inline-flex rounded-[2px] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-0.5 text-[11px] font-bold">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPackageBillingPeriods((cur) => ({
                                        ...cur,
                                        [pkg.id]: 'monthly',
                                      }))
                                    }
                                    className={`rounded-[2px] px-2 py-1 transition-colors ${
                                      billing === 'monthly'
                                        ? 'bg-[#0A0806] text-[#D6FF68]'
                                        : 'text-[var(--scms-text-muted)] hover:text-[#0A0806]'
                                    }`}
                                  >
                                    Tháng
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPackageBillingPeriods((cur) => ({
                                        ...cur,
                                        [pkg.id]: 'yearly',
                                      }));
                                      setPackageQuantities((cur) => ({
                                        ...cur,
                                        [pkg.id]: Math.min(cur[pkg.id] ?? 1, 3),
                                      }));
                                    }}
                                    className={`rounded-[2px] px-2 py-1 transition-colors ${
                                      billing === 'yearly'
                                        ? 'bg-[#0A0806] text-[#D6FF68]'
                                        : 'text-[var(--scms-text-muted)] hover:text-[#0A0806]'
                                    }`}
                                  >
                                    Năm
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </div>

                          {(() => {
                            const qty = getPackageQuantity(pkg);
                            const quote = quotePackage(pkg, billing, qty);
                            const discountAmount = quote.gross - quote.total;
                            const maxQty = billing === 'yearly' ? 3 : 6;
                            return (
                              <div className="mt-3 space-y-2 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <label
                                    htmlFor={`quantity-${pkg.id}`}
                                    className="text-xs font-semibold text-[var(--scms-text-secondary)]"
                                  >
                                    Số lượng chu kỳ
                                  </label>
                                  <select
                                    id={`quantity-${pkg.id}`}
                                    value={qty}
                                    onChange={(event) =>
                                      setPackageQuantities((values) => ({
                                        ...values,
                                        [pkg.id]: Number(event.target.value) || 1,
                                      }))
                                    }
                                    className="scms-select h-8 w-auto py-1 text-xs font-semibold"
                                  >
                                    {Array.from({ length: maxQty }, (_, idx) => {
                                      const n = idx + 1;
                                      const pct =
                                        billing === 'monthly'
                                          ? n >= 6
                                            ? 10
                                            : n >= 3
                                              ? 5
                                              : 0
                                          : 0;
                                      return (
                                        <option key={n} value={n}>
                                          {n} {billing === 'yearly' ? 'năm' : 'tháng'}
                                          {pct > 0 ? ` (−${pct}%)` : ''}
                                        </option>
                                      );
                                    })}
                                  </select>
                                </div>
                                {qty > 1 ? (
                                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--scms-border)] pt-2 text-xs">
                                    <span className="text-[var(--scms-text-muted)]">
                                      {quote.discountPct > 0
                                        ? `Ưu đãi −${quote.discountPct}% (−${discountAmount.toLocaleString('vi-VN')}₫)`
                                        : `Tổng ${qty} ${billing === 'yearly' ? 'năm' : 'tháng'}`}
                                    </span>
                                    <span className="flex items-baseline gap-1.5 tabular-nums">
                                      {quote.discountPct > 0 ? (
                                        <span className="text-[11px] text-[var(--scms-text-muted)] line-through">
                                          {quote.gross.toLocaleString('vi-VN')}₫
                                        </span>
                                      ) : null}
                                      <span className="font-extrabold text-[#0A0806]">
                                        {quote.total.toLocaleString('vi-VN')}₫
                                      </span>
                                    </span>
                                  </div>
                                ) : null}
                              </div>
                            );
                          })()}

                          {pkg.features.length > 0 ? (
                            <ul className="mt-5 space-y-2.5 text-xs text-[var(--scms-text-secondary)]">
                              {pkg.features.slice(0, 5).map((f) => (
                                <li key={f.id} className="flex items-start gap-2.5">
                                  <Check
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--scms-accent-text)]"
                                    aria-hidden="true"
                                  />
                                  <span
                                    className={f.isHighlighted ? 'font-bold text-[#0A0806]' : ''}
                                  >
                                    {f.text}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>

                        <div className="mt-6 space-y-2.5 border-t border-[var(--scms-border)] pt-5">
                          {pendingSub ? (
                            <button
                              type="button"
                              onClick={() => setActiveTab('subscriptions')}
                              className="inline-flex h-11 w-full items-center justify-center rounded-[2px] border border-[#0A0806] bg-white px-4 text-xs font-extrabold tracking-[0.08em] text-[#0A0806] uppercase transition-colors hover:bg-[#0A0806] hover:text-[#D6FF68]"
                            >
                              Đang có đơn chờ thanh toán · Xem ngay
                            </button>
                          ) : primaryActiveSub ? (
                            pkg.id === primaryActiveSub.packageId ? (
                              <button
                                type="button"
                                onClick={() => setActiveTab('subscriptions')}
                                className="inline-flex h-11 w-full items-center justify-center rounded-[2px] border border-[#0A0806] bg-[#0A0806] px-4 text-xs font-extrabold tracking-[0.1em] text-[#D6FF68] uppercase transition-colors hover:bg-[#1D1915]"
                              >
                                Đang sử dụng · Gia hạn
                              </button>
                            ) : upgradeCandidateIds.has(pkg.id) ? (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => {
                                  setUpgradeTargets((cur) => ({ ...cur, [primaryActiveSub.id]: pkg.id }));
                                  setActiveTab('subscriptions');
                                }}
                                className="inline-flex h-11 w-full items-center justify-center rounded-[2px] border border-[#0A0806] bg-[#D6FF68] px-4 text-xs font-extrabold tracking-[0.1em] text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] disabled:cursor-not-allowed disabled:opacity-55"
                              >
                                Nâng cấp lên gói này
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled
                                className="inline-flex h-11 w-full cursor-not-allowed items-center justify-center rounded-[2px] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-4 text-xs font-bold text-[var(--scms-text-muted)] uppercase"
                              >
                                Đang dùng gói hạng cao hơn
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              disabled={
                                saving || (pkg.monthlyPrice === null && pkg.yearlyPrice === null)
                              }
                              onClick={() => void handleMemberSubscribe(pkg)}
                              className="inline-flex h-11 w-full items-center justify-center rounded-[2px] border border-[#0A0806] bg-[#D6FF68] px-4 text-xs font-extrabold tracking-[0.1em] text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] disabled:cursor-not-allowed disabled:opacity-55"
                            >
                              {saving ? 'Đang xử lý...' : 'Đăng ký ngay'}
                            </button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            fullWidth
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                            loading={loadingPackageId === pkg.id}
                            onClick={() => void showPackageDetails(pkg)}
                          >
                            Xem chi tiết gói
                          </Button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                /* TailAdmin Light/Dark Management Cards for Staff */
                <div className={staffPackagesGridClass}>
                  {packages.map((pkg) => {
                    const billing = getPackageBillingPeriod(pkg);
                    const displayedPrice =
                      billing === 'yearly' ? pkg.yearlyPrice : pkg.monthlyPrice;
                    const isFeatured = featuredPackageId !== null && pkg.id === featuredPackageId;

                    return (
                      <article
                        key={pkg.id}
                        className={`relative flex flex-col justify-between rounded-[var(--scms-radius-card)] border p-5 transition-all ${
                          isFeatured
                            ? 'border-[var(--scms-accent-border)] bg-[var(--scms-surface)] shadow-[var(--scms-shadow-card)] ring-1 ring-[var(--scms-accent-border)]'
                            : 'border-[var(--scms-border)] bg-[var(--scms-surface)] hover:border-[var(--scms-border-strong)]'
                        }`}
                      >
                        {isFeatured ? (
                          <div
                            aria-hidden="true"
                            className="absolute inset-x-0 top-0 h-[3px] rounded-t-[var(--scms-radius-card)] bg-[var(--scms-accent-hover)]"
                          />
                        ) : null}

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              title={PACKAGE_TYPE_LABELS[pkg.packageType] ?? pkg.packageType}
                              className="min-w-0 truncate text-[11px] font-bold tracking-wider text-[var(--scms-accent-text)] uppercase"
                            >
                              {PACKAGE_TYPE_LABELS[pkg.packageType] ?? pkg.packageType}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] whitespace-nowrap text-[var(--scms-text-muted)]">
                              #{pkg.id}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-start justify-between gap-2">
                            <h3 className="min-w-0 text-lg font-extrabold tracking-tight text-[var(--scms-text)]">
                              {pkg.name}
                            </h3>
                            <StatusBadge
                              label={pkg.isActive ? 'Đang mở bán' : 'Tạm ngưng'}
                              tone={pkg.isActive ? 'lime' : 'amber'}
                            />
                          </div>

                          <p className="mt-2.5 text-sm leading-relaxed text-[var(--scms-text-secondary)]">
                            {pkg.tagline || pkg.description || 'Gói hội viên tiêu chuẩn tại SmartGym.'}
                          </p>

                          <div className="mt-4 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3.5">
                            <div className="flex items-baseline justify-between gap-2">
                              <div>
                                {displayedPrice !== null ? (
                                  <div className="flex items-baseline gap-1">
                                    <span className="font-display text-3xl font-extrabold tracking-tight text-[var(--scms-text)] tabular-nums">
                                      {displayedPrice.toLocaleString('vi-VN')}₫
                                    </span>
                                    <span className="text-xs font-medium text-[var(--scms-text-muted)]">
                                      /{billing === 'yearly' ? 'năm' : 'tháng'}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-sm font-semibold text-[var(--scms-text-muted)]">
                                    Liên hệ báo giá
                                  </span>
                                )}
                              </div>

                              {pkg.monthlyPrice !== null && pkg.yearlyPrice !== null ? (
                                <div className="inline-flex rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-0.5 text-[11px] font-semibold">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPackageBillingPeriods((cur) => ({
                                        ...cur,
                                        [pkg.id]: 'monthly',
                                      }))
                                    }
                                    className={`rounded-[calc(var(--scms-radius-btn)-2px)] px-2 py-1 transition-colors ${
                                      billing === 'monthly'
                                        ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)]'
                                        : 'text-[var(--scms-text-muted)] hover:text-[var(--scms-text)]'
                                    }`}
                                  >
                                    Tháng
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPackageBillingPeriods((cur) => ({
                                        ...cur,
                                        [pkg.id]: 'yearly',
                                      }))
                                    }
                                    className={`rounded-[calc(var(--scms-radius-btn)-2px)] px-2 py-1 transition-colors ${
                                      billing === 'yearly'
                                        ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)]'
                                        : 'text-[var(--scms-text-muted)] hover:text-[var(--scms-text)]'
                                    }`}
                                  >
                                    Năm
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </div>

                          {pkg.features.length > 0 ? (
                            <ul className="mt-4 space-y-2 text-xs text-[var(--scms-text-secondary)]">
                              {pkg.features.slice(0, 5).map((f) => (
                                <li key={f.id} className="flex items-start gap-2">
                                  {f.isHighlighted ? (
                                    <Sparkles
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--scms-accent-text)]"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Check
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--scms-accent-text)]"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span
                                    className={
                                      f.isHighlighted ? 'font-semibold text-[var(--scms-text)]' : ''
                                    }
                                  >
                                    {f.text}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>

                        <div className="mt-5 space-y-2.5 border-t border-[var(--scms-border)] pt-4">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<Eye className="h-3.5 w-3.5" />}
                              loading={loadingPackageId === pkg.id}
                              onClick={() => void showPackageDetails(pkg)}
                              className="flex-1"
                            >
                              Chi tiết
                            </Button>
                          </div>

                          {isManager ? (
                            <div className="flex flex-wrap gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                                onClick={() => beginEdit(pkg)}
                              >
                                Sửa
                              </Button>
                              {pkg.isActive ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={saving}
                                  leftIcon={<PauseCircle className="h-3.5 w-3.5" />}
                                  className="border border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] font-semibold text-[var(--scms-warn-text)] hover:opacity-90"
                                  onClick={() =>
                                    void runAction(
                                      () => membershipApi.suspendPackage(pkg.id),
                                      `Đã tạm ngưng gói tập ${pkg.name}.`,
                                    )
                                  }
                                >
                                  Tạm ngưng
                                </Button>
                              ) : (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={saving}
                                  leftIcon={<PlayCircle className="h-3.5 w-3.5" />}
                                  className="border border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] font-semibold text-[var(--scms-success-text)] hover:opacity-90"
                                  onClick={() =>
                                    void runAction(
                                      () => membershipApi.reactivatePackage(pkg.id),
                                      `Đã kích hoạt lại gói tập ${pkg.name}.`,
                                    )
                                  }
                                >
                                  Mở bán lại
                                </Button>
                              )}
                              <Button
                                variant="danger"
                                size="sm"
                                disabled={saving}
                                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Xóa gói tập ${pkg.name} (${pkg.id})? Nếu gói đã được đăng ký, hệ thống sẽ tự động tạm ngưng bán để bảo toàn lịch sử; nếu chưa có hội viên sử dụng, gói sẽ được xóa hoàn toàn.`,
                                    )
                                  ) {
                                    void runAction(
                                      () => membershipApi.deletePackage(pkg.id),
                                      `Đã xử lý xóa gói tập ${pkg.name}.`,
                                    );
                                  }
                                }}
                              >
                                Xóa
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </SectionCard>
          ) : null}

          {activeTab === 'subscriptions' ? (
            <SectionCard
              title="Gói tập của tôi"
              subtitle="Theo dõi thời hạn hiệu lực, trạng thái thanh toán và thao tác gia hạn hoặc nâng cấp gói."
            >
              {subscriptions.length === 0 ? (
                <EmptyState
                  icon={CreditCard}
                  title="Chưa có gói tập nào"
                  description="Bạn chưa đăng ký gói hội viên nào. Hãy khám phá danh mục gói đang mở bán."
                  action={
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setActiveTab('packages')}
                    >
                      Xem gói đang mở bán
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-4">
                  {(() => {
                    const renderSubscriptionCard = (sub: SubscriptionItem) => {
                      const status = sub.paymentStatus.toLowerCase();
                      const statusMeta = SUBSCRIPTION_STATUS_META[status] ?? {
                        label: sub.paymentStatus,
                        tone: 'slate' as StatusTone,
                      };
                      const canRenew = ['completed', 'expired'].includes(status);
                      const canCancel = isMember
                        ? status === 'pending'
                        : ['pending', 'completed', 'suspended'].includes(status) &&
                          sub.endDate.slice(0, 10) >= today;
                      const isMemberActivePass = isMember && sub.isActive && status === 'completed';
                      const currentPackage = packages.find((pkg) => pkg.id === sub.packageId);
                      const upgradeCandidates = currentPackage
                        ? activePackages.filter((pkg) => pkg.tierRank > currentPackage.tierRank)
                        : [];
                      const selectedUpgradePackage = upgradeCandidates.find((pkg) => pkg.id === upgradeTargets[sub.id]);
                      const selectedUpgradePeriod = selectedUpgradePackage
                        ? getUpgradeBillingPeriod(sub.id, selectedUpgradePackage)
                        : null;
                      const selectedUpgradeQuantity = selectedUpgradePackage
                        ? getUpgradeQuantity(sub.id, selectedUpgradePackage)
                        : 1;
                      const selectedUpgradeMaximum = selectedUpgradePeriod === 'yearly' ? 3 : 6;
                      const activeQuote = upgradeQuotes[sub.id];
                      const clampedRenewalQty = Math.min(
                        renewalQuantity,
                        renewalBillingPeriod === 'yearly' ? 3 : 6,
                      );
                      const renewalQuote = currentPackage
                        ? quotePackage(
                            currentPackage,
                            renewalBillingPeriod as 'monthly' | 'yearly',
                            clampedRenewalQty,
                          )
                        : null;
                      const renewalDiscountAmount = renewalQuote
                        ? renewalQuote.gross - renewalQuote.total
                        : 0;

                    if (isMemberActivePass) {
                      return (
                        <article
                          key={sub.id}
                          className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-[2px] border-2 border-[#0A0806] bg-[#0A0806] p-5 text-white sm:flex-row sm:items-center"
                        >
                          <div
                            aria-hidden="true"
                            className="absolute inset-y-0 left-0 w-1.5 bg-[#D6FF68]"
                          />
                          <div className="space-y-2 pl-2">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <h3 className="font-display text-xl font-extrabold tracking-tight text-white uppercase">
                                {sub.packageName ?? sub.packageId ?? 'Gói hội viên đã lưu'}
                              </h3>
                              <span className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#D6FF68] px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider text-[#0A0806] uppercase">
                                <span
                                  aria-hidden="true"
                                  className="h-1.5 w-1.5 rounded-full bg-[#0A0806]"
                                />
                                {statusMeta.label}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/75">
                              <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <Calendar className="h-3.5 w-3.5 text-[#D6FF68]" aria-hidden="true" />
                                {sub.startDate.slice(0, 10)} → {sub.endDate.slice(0, 10)}
                              </span>
                              <span className="font-bold text-[#D6FF68] tabular-nums">
                                {sub.totalAmount.toLocaleString('vi-VN')}₫
                              </span>
                              <span>
                                Chu kỳ:{' '}
                                {sub.billingPeriod === 'yearly'
                                  ? 'Hàng năm'
                                  : sub.billingPeriod === 'monthly'
                                    ? 'Hàng tháng'
                                    : (sub.billingPeriod ?? '—')}
                              </span>
                              <span>Tự gia hạn: {sub.autoRenew ? 'Bật' : 'Tắt'}</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pl-2 sm:pl-0">
                            {upgradeCandidates.length > 0 ? (
                              <>
                                <select
                                  aria-label="Chọn gói nâng cấp"
                                  value={upgradeTargets[sub.id] ?? ''}
                                  onChange={(event) => {
                                    setUpgradeTargets((values) => ({ ...values, [sub.id]: event.target.value }));
                                    setUpgradeQuotes((quotes) => { const next = { ...quotes }; delete next[sub.id]; return next; });
                                  }}
                                  className="h-8 max-w-44 rounded-[2px] border border-white/25 bg-white/10 px-2 text-xs text-white"
                                >
                                  <option value="" className="bg-[#0A0806] text-white">Chọn gói nâng cấp</option>
                                  {upgradeCandidates.map((pkg) => <option key={pkg.id} value={pkg.id} className="bg-[#0A0806] text-white">{pkg.name}</option>)}
                                </select>
                                {selectedUpgradePackage && selectedUpgradePeriod ? (
                                  <>
                                    <select
                                      aria-label="Chu kỳ gói nâng cấp"
                                      value={selectedUpgradePeriod}
                                      onChange={(event) => {
                                        const period = event.target.value as 'monthly' | 'yearly';
                                        setUpgradeBillingPeriods((values) => ({ ...values, [sub.id]: period }));
                                        setUpgradeQuantities((values) => ({
                                          ...values,
                                          [sub.id]: Math.min(values[sub.id] ?? 1, period === 'yearly' ? 3 : 6),
                                        }));
                                        setUpgradeQuotes((quotes) => { const next = { ...quotes }; delete next[sub.id]; return next; });
                                      }}
                                      className="h-8 rounded-[2px] border border-white/25 bg-white/10 px-2 text-xs text-white"
                                    >
                                      {selectedUpgradePackage.monthlyPrice !== null ? <option value="monthly" className="bg-[#0A0806] text-white">Theo tháng</option> : null}
                                      {selectedUpgradePackage.yearlyPrice !== null ? <option value="yearly" className="bg-[#0A0806] text-white">Theo năm</option> : null}
                                    </select>
                                    <select
                                      aria-label="Số chu kỳ gói nâng cấp"
                                      value={selectedUpgradeQuantity}
                                      onChange={(event) => {
                                        const quantity = Math.min(Math.max(Number(event.target.value) || 1, 1), selectedUpgradeMaximum);
                                        setUpgradeQuantities((values) => ({ ...values, [sub.id]: quantity }));
                                        setUpgradeQuotes((quotes) => { const next = { ...quotes }; delete next[sub.id]; return next; });
                                      }}
                                      className="h-8 rounded-[2px] border border-white/25 bg-white/10 px-2 text-xs text-white"
                                    >
                                      {Array.from({ length: selectedUpgradeMaximum }, (_, idx) => {
                                        const n = idx + 1;
                                        const pct =
                                          selectedUpgradePeriod === 'monthly'
                                            ? n >= 6
                                              ? 10
                                              : n >= 3
                                                ? 5
                                                : 0
                                            : 0;
                                        return (
                                          <option key={n} value={n} className="bg-[#0A0806] text-white">
                                            {n} {selectedUpgradePeriod === 'yearly' ? 'năm' : 'tháng'}
                                            {pct > 0 ? ` (−${pct}%)` : ''}
                                          </option>
                                        );
                                      })}
                                    </select>
                                  </>
                                ) : null}
                                <button type="button" disabled={saving || !upgradeTargets[sub.id]} onClick={() => void previewMemberUpgrade(sub)}
                                  className="inline-flex h-8 items-center justify-center rounded-[2px] border border-[#D6FF68] px-3 text-xs font-bold text-[#D6FF68] disabled:opacity-50">
                                  Xem khấu trừ
                                </button>
                                {activeQuote && upgradeTargets[sub.id] && activeQuote.packageId === upgradeTargets[sub.id] ? (
                                  <div className="w-full space-y-1.5 rounded-[2px] border border-white/20 bg-black/35 p-3.5 text-xs text-white/85">
                                    <p className="text-[11px] font-bold tracking-wider text-[#D6FF68] uppercase">
                                      Chi tiết khấu trừ nâng cấp · {activeQuote.packageName}
                                    </p>
                                    {activeQuote.totalDays > 0 ? (
                                      <>
                                        <div className="flex items-center justify-between gap-2 tabular-nums">
                                          <span className="text-white/70">Tiền thực trả gói cũ</span>
                                          <span>{activeQuote.originalAmount.toLocaleString('vi-VN')}₫</span>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 tabular-nums">
                                          <span className="text-white/70">
                                            Đã sử dụng ({activeQuote.usedDays}/{activeQuote.totalDays} ngày)
                                          </span>
                                          <span className="text-white/70">
                                            −{activeQuote.usedValue.toLocaleString('vi-VN')}₫
                                          </span>
                                        </div>
                                      </>
                                    ) : null}
                                    <div className="flex items-center justify-between gap-2 tabular-nums">
                                      <span className="text-white/70">
                                        Giá trị còn lại được khấu trừ
                                        {activeQuote.totalDays > 0 ? ` (${activeQuote.remainingDays} ngày)` : ''}
                                      </span>
                                      <span className="font-semibold text-[#D6FF68]">
                                        −{activeQuote.creditApplied.toLocaleString('vi-VN')}₫
                                      </span>
                                    </div>
                                    <div className="my-1 border-t border-white/15" />
                                    {activeQuote.grossPackagePrice > 0 ? (
                                      <div className="flex items-center justify-between gap-2 tabular-nums">
                                        <span className="text-white/70">
                                          Giá gốc gói mới ({activeQuote.quantity}{' '}
                                          {activeQuote.billingPeriod === 'yearly' ? 'năm' : 'tháng'})
                                        </span>
                                        <span>{activeQuote.grossPackagePrice.toLocaleString('vi-VN')}₫</span>
                                      </div>
                                    ) : null}
                                    {activeQuote.discountAmount > 0 ? (
                                      <div className="flex items-center justify-between gap-2 tabular-nums">
                                        <span className="text-white/70">
                                          Ưu đãi mua nhiều tháng (−{activeQuote.discountPct}%)
                                        </span>
                                        <span className="font-semibold text-[#D6FF68]">
                                          −{activeQuote.discountAmount.toLocaleString('vi-VN')}₫
                                        </span>
                                      </div>
                                    ) : null}
                                    <div className="flex items-center justify-between gap-2 tabular-nums">
                                      <span className="text-white/80">Giá gói mới sau ưu đãi</span>
                                      <span className="font-semibold text-white">
                                        {activeQuote.newPackagePrice.toLocaleString('vi-VN')}₫
                                      </span>
                                    </div>
                                    <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-white/20 pt-2 text-sm font-extrabold text-[#D6FF68] tabular-nums">
                                      <span>Số tiền cần thanh toán thêm</span>
                                      <span>{activeQuote.amountDue.toLocaleString('vi-VN')}₫</span>
                                    </div>
                                    <p className="text-[11px] text-white/60 tabular-nums">
                                      Hiệu lực gói mới dự kiến: {activeQuote.startDate.slice(0, 10)} →{' '}
                                      {activeQuote.endDate.slice(0, 10)}
                                    </p>
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => void handleMemberUpgrade(sub)}
                                      className="mt-2 inline-flex h-9 items-center justify-center rounded-[2px] bg-[#D6FF68] px-4 text-xs font-extrabold tracking-wider text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] disabled:opacity-50"
                                    >
                                      Xác nhận nâng cấp
                                    </button>
                                  </div>
                                ) : null}
                              </>
                            ) : null}
                            {canRenew ? (
                              <>
                                <select
                                  aria-label="Chu kỳ gia hạn"
                                  value={renewalBillingPeriod}
                                  onChange={(e) => {
                                    const nextPeriod = e.target.value;
                                    setRenewalBillingPeriod(nextPeriod);
                                    if (nextPeriod === 'yearly') {
                                      setRenewalQuantity((cur) => Math.min(cur, 3));
                                    }
                                  }}
                                  className="h-8 rounded-[2px] border border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white focus:border-[#D6FF68] focus:outline-none"
                                >
                                  <option value="monthly" className="bg-[#0A0806] text-white">
                                    Theo tháng
                                  </option>
                                  <option value="yearly" className="bg-[#0A0806] text-white">
                                    Theo năm
                                  </option>
                                </select>
                                <select
                                  aria-label="Số chu kỳ gia hạn"
                                  value={clampedRenewalQty}
                                  onChange={(event) => setRenewalQuantity(Number(event.target.value) || 1)}
                                  className="h-8 rounded-[2px] border border-white/25 bg-white/10 px-2 text-xs text-white"
                                >
                                  {Array.from(
                                    { length: renewalBillingPeriod === 'yearly' ? 3 : 6 },
                                    (_, idx) => {
                                      const n = idx + 1;
                                      const pct =
                                        renewalBillingPeriod === 'monthly'
                                          ? n >= 6
                                            ? 10
                                            : n >= 3
                                              ? 5
                                              : 0
                                          : 0;
                                      return (
                                        <option key={n} value={n} className="bg-[#0A0806] text-white">
                                          {n} {renewalBillingPeriod === 'yearly' ? 'năm' : 'tháng'}
                                          {pct > 0 ? ` (−${pct}%)` : ''}
                                        </option>
                                      );
                                    },
                                  )}
                                </select>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() =>
                                    void runAction(
                                      () =>
                                        membershipApi.renew(
                                          sub.id,
                                          renewalBillingPeriod,
                                          paymentMethod,
                                          clampedRenewalQty,
                                        ),
                                      'Đã gửi yêu cầu gia hạn gói tập.',
                                    )
                                  }
                                  className="inline-flex h-8 items-center justify-center rounded-[2px] bg-[#D6FF68] px-3.5 text-xs font-extrabold tracking-wider text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] disabled:opacity-55"
                                >
                                  Gia hạn
                                </button>
                                {renewalQuote && renewalQuote.total > 0 ? (
                                  <div className="w-full flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/80 tabular-nums">
                                    <span>
                                      Tạm tính gia hạn ({clampedRenewalQty}{' '}
                                      {renewalBillingPeriod === 'yearly' ? 'năm' : 'tháng'})
                                      {renewalQuote.discountPct > 0
                                        ? ` · Ưu đãi −${renewalQuote.discountPct}% (−${renewalDiscountAmount.toLocaleString('vi-VN')}₫)`
                                        : ''}
                                    </span>
                                    <span className="flex items-baseline gap-1.5">
                                      {renewalQuote.discountPct > 0 ? (
                                        <span className="text-[11px] text-white/45 line-through">
                                          {renewalQuote.gross.toLocaleString('vi-VN')}₫
                                        </span>
                                      ) : null}
                                      <span className="font-extrabold text-[#D6FF68]">
                                        {renewalQuote.total.toLocaleString('vi-VN')}₫
                                      </span>
                                    </span>
                                  </div>
                                ) : null}
                              </>
                            ) : null}

                            {canCancel ? (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => {
                                  if (window.confirm('Bạn muốn hủy gói tập này?')) {
                                    void runAction(
                                      () => membershipApi.cancel(sub.id),
                                      'Đã hủy gói tập.',
                                    );
                                  }
                                }}
                                className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-red-400/50 bg-red-500/15 px-3 text-xs font-bold text-red-200 transition-colors hover:bg-red-500/25 disabled:opacity-55"
                              >
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Hủy
                              </button>
                            ) : null}
                          </div>
                        </article>
                      );
                    }

                    return (
                      <article
                        key={sub.id}
                        className="flex flex-col justify-between gap-4 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4 sm:flex-row sm:items-center"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="text-base font-bold text-[var(--scms-text)]">
                              {sub.packageName ?? sub.packageId ?? 'Gói hội viên đã lưu'}
                            </h3>
                            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--scms-text-muted)]">
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                              <Calendar
                                className="h-3.5 w-3.5 text-[var(--scms-accent-text)]"
                                aria-hidden="true"
                              />
                              {sub.startDate.slice(0, 10)} → {sub.endDate.slice(0, 10)}
                            </span>
                            <span className="font-bold text-[var(--scms-accent-text)] tabular-nums">
                              {sub.totalAmount.toLocaleString('vi-VN')}₫
                            </span>
                            <span>
                              Chu kỳ:{' '}
                              {sub.billingPeriod === 'yearly'
                                ? 'Hàng năm'
                                : sub.billingPeriod === 'monthly'
                                  ? 'Hàng tháng'
                                  : (sub.billingPeriod ?? '—')}
                            </span>
                            <span>Tự gia hạn: {sub.autoRenew ? 'Bật' : 'Tắt'}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {status === 'pending' ? (
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={saving}
                              loading={payingSubId === sub.id}
                              leftIcon={<QrCode className="h-3.5 w-3.5" />}
                              onClick={() => void handlePaySubscriptionWithVnPay(sub.id)}
                            >
                              Thanh toán VNPay (QR)
                            </Button>
                          ) : null}

                          {canRenew ? (
                            <>
                              <select
                                aria-label="Chu kỳ gia hạn"
                                value={renewalBillingPeriod}
                                onChange={(e) => {
                                  const nextPeriod = e.target.value;
                                  setRenewalBillingPeriod(nextPeriod);
                                  if (nextPeriod === 'yearly') {
                                    setRenewalQuantity((cur) => Math.min(cur, 3));
                                  }
                                }}
                                className="scms-select w-auto py-1.5 text-xs"
                              >
                                <option value="monthly">Theo tháng</option>
                                <option value="yearly">Theo năm</option>
                              </select>
                              <select
                                aria-label="Số chu kỳ gia hạn"
                                value={clampedRenewalQty}
                                onChange={(event) => setRenewalQuantity(Number(event.target.value) || 1)}
                                className="scms-select w-auto py-1.5 text-xs"
                              >
                                {Array.from(
                                  { length: renewalBillingPeriod === 'yearly' ? 3 : 6 },
                                  (_, idx) => {
                                    const n = idx + 1;
                                    const pct =
                                      renewalBillingPeriod === 'monthly'
                                        ? n >= 6
                                          ? 10
                                          : n >= 3
                                            ? 5
                                            : 0
                                        : 0;
                                    return (
                                      <option key={n} value={n}>
                                        {n} {renewalBillingPeriod === 'yearly' ? 'năm' : 'tháng'}
                                        {pct > 0 ? ` (−${pct}%)` : ''}
                                      </option>
                                    );
                                  },
                                )}
                              </select>
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={saving}
                                onClick={() =>
                                  void runAction(
                                    () =>
                                      membershipApi.renew(
                                        sub.id,
                                        renewalBillingPeriod,
                                        paymentMethod,
                                        clampedRenewalQty,
                                      ),
                                    'Đã gửi yêu cầu gia hạn gói tập.',
                                  )
                                }
                              >
                                Gia hạn
                              </Button>
                              {renewalQuote && renewalQuote.total > 0 ? (
                                <span className="text-xs font-semibold text-[var(--scms-text-secondary)] tabular-nums">
                                  {renewalQuote.discountPct > 0 ? (
                                    <>
                                      <span className="mr-1 text-[var(--scms-text-muted)] line-through">
                                        {renewalQuote.gross.toLocaleString('vi-VN')}₫
                                      </span>
                                      <span className="font-bold text-[var(--scms-accent-text)]">
                                        {renewalQuote.total.toLocaleString('vi-VN')}₫
                                      </span>
                                      <span className="ml-1 text-[11px] text-[var(--scms-text-muted)]">
                                        (−{renewalQuote.discountPct}%: −{renewalDiscountAmount.toLocaleString('vi-VN')}₫)
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-bold text-[var(--scms-accent-text)]">
                                      {renewalQuote.total.toLocaleString('vi-VN')}₫
                                    </span>
                                  )}
                                </span>
                              ) : null}
                            </>
                          ) : null}

                          {isManager && status === 'completed' && sub.isActive ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={saving}
                              className="border border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] font-semibold text-[var(--scms-warn-text)] hover:opacity-90"
                              onClick={() =>
                                void runAction(
                                  () => membershipApi.suspendSubscription(sub.id),
                                  'Đã tạm ngưng gói tập.',
                                )
                              }
                            >
                              Tạm ngưng
                            </Button>
                          ) : null}

                          {isManager &&
                          status === 'suspended' &&
                          sub.endDate.slice(0, 10) >= today ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={saving}
                              className="border border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] font-semibold text-[var(--scms-success-text)] hover:opacity-90"
                              onClick={() =>
                                void runAction(
                                  () => membershipApi.reactivateSubscription(sub.id),
                                  'Đã kích hoạt lại gói tập.',
                                )
                              }
                            >
                              Kích hoạt lại
                            </Button>
                          ) : null}

                          {canCancel && !['cancelled', 'expired'].includes(status) ? (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={saving}
                              leftIcon={<XCircle className="h-3.5 w-3.5" />}
                              onClick={() => {
                                if (window.confirm('Bạn muốn hủy gói tập này?')) {
                                  void runAction(
                                    () => membershipApi.cancel(sub.id),
                                    'Đã hủy gói tập.',
                                  );
                                }
                              }}
                            >
                              Hủy
                            </Button>
                          ) : null}
                        </div>
                      </article>
                    );
                    };

                    return (
                      <>
                        {currentSubscriptions.length > 0 ? (
                          <div className="space-y-3">
                            {currentSubscriptions.map(renderSubscriptionCard)}
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-4 py-3 text-sm text-[var(--scms-text-secondary)]">
                            <span>Hiện tại bạn chưa có gói tập nào đang hiệu lực hoặc chờ thanh toán.</span>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => setActiveTab('packages')}
                            >
                              Xem gói đang mở bán
                            </Button>
                          </div>
                        )}

                        {pastSubscriptions.length > 0 ? (
                          <div className="border-t border-[var(--scms-border)] pt-3">
                            <button
                              type="button"
                              onClick={() => setShowPastSubscriptions((v) => !v)}
                              className="inline-flex items-center gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3 py-1.5 text-xs font-semibold text-[var(--scms-text-secondary)] transition-colors hover:border-[var(--scms-border-strong)] hover:text-[var(--scms-text)]"
                            >
                              <span>
                                {showPastSubscriptions
                                  ? `Ẩn lịch sử gói tập cũ (${pastSubscriptions.length})`
                                  : `Xem lịch sử gói tập cũ (${pastSubscriptions.length})`}
                              </span>
                            </button>
                            {showPastSubscriptions ? (
                              <div className="mt-3 space-y-2.5 opacity-90">
                                {pastSubscriptions.map(renderSubscriptionCard)}
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </>
                    );
                  })()}
                </div>
              )}
            </SectionCard>
          ) : null}

          {activeTab === 'profile' && profile ? (
            <SectionCard
              title="Hồ sơ cá nhân"
              subtitle="Cập nhật thông tin liên hệ và hồ sơ tập luyện của bạn."
              actions={
                <div className="flex items-center gap-2">
                  <StatusBadge
                    label={ROLE_LABELS[profile.role as UserRole] ?? profile.role}
                    tone="lime"
                  />
                  {profile.memberCode ? (
                    <span className="rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--scms-accent-text)]">
                      {profile.memberCode}
                    </span>
                  ) : null}
                </div>
              }
            >
              <div className="mb-6 flex items-center gap-4 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] bg-[var(--scms-accent)] text-base font-extrabold text-[var(--scms-accent-ink)]">
                  {getInitials(profile.fullName)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-base font-bold text-[var(--scms-text)]">
                    {profile.fullName}
                  </p>
                  <p className="truncate text-xs text-[var(--scms-text-muted)]">
                    {profile.email ?? 'Chưa cập nhật email'} ·{' '}
                    {profile.phoneNumber ?? 'Chưa có SĐT'}
                  </p>
                </div>
              </div>

              <form onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <label htmlFor="prof-fullname" className="scms-label">
                    Họ tên <span className="text-[var(--scms-danger)]">*</span>
                  </label>
                  <input
                    id="prof-fullname"
                    name="fullName"
                    required
                    defaultValue={profile.fullName}
                    className="scms-input"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prof-email" className="scms-label">
                    Email <span className="text-[var(--scms-danger)]">*</span>
                  </label>
                  <input
                    id="prof-email"
                    name="email"
                    type="email"
                    required
                    defaultValue={profile.email ?? ''}
                    className="scms-input"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prof-phone" className="scms-label">
                    Số điện thoại
                  </label>
                  <input
                    id="prof-phone"
                    name="phoneNumber"
                    defaultValue={profile.phoneNumber ?? ''}
                    className="scms-input"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prof-dob" className="scms-label">
                    Ngày sinh
                  </label>
                  <input
                    id="prof-dob"
                    name="dateOfBirth"
                    type="date"
                    max={today}
                    defaultValue={profile.dateOfBirth?.slice(0, 10) ?? ''}
                    className="scms-input"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prof-gender" className="scms-label">
                    Giới tính
                  </label>
                  <select
                    id="prof-gender"
                    name="gender"
                    defaultValue={profile.gender ?? ''}
                    className="scms-select"
                  >
                    <option value="">Chưa chọn</option>
                    {profile.gender && !['Nam', 'Nữ', 'Khác'].includes(profile.gender) ? (
                      <option value={profile.gender}>{profile.gender}</option>
                    ) : null}
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prof-emergency" className="scms-label">
                    Liên hệ khẩn cấp
                  </label>
                  <input
                    id="prof-emergency"
                    name="emergencyContact"
                    defaultValue={profile.emergencyContact ?? ''}
                    className="scms-input"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                  <label htmlFor="prof-address" className="scms-label">
                    Địa chỉ
                  </label>
                  <input
                    id="prof-address"
                    name="address"
                    defaultValue={profile.address ?? ''}
                    className="scms-input"
                  />
                </div>

                {profile.role === USER_ROLES.MEMBER ? (
                  <>
                    <div className="space-y-1.5">
                      <label htmlFor="prof-goal" className="scms-label">
                        Mục tiêu tập luyện
                      </label>
                      <select
                        id="prof-goal"
                        name="trainingGoal"
                        defaultValue={profile.trainingGoal ?? ''}
                        className="scms-select"
                      >
                        <option value="">Chưa chọn</option>
                        {profile.trainingGoal && !catalogOptions?.trainingGoals.some((item) => item.value === profile.trainingGoal) ? <option value={profile.trainingGoal}>{profile.trainingGoal} (giá trị cũ)</option> : null}
                        {(catalogOptions?.trainingGoals ?? []).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="prof-level" className="scms-label">
                        Trình độ
                      </label>
                      <select
                        id="prof-level"
                        name="trainingLevel"
                        defaultValue={profile.trainingLevel ?? ''}
                        className="scms-select"
                      >
                        <option value="">Chưa chọn</option>
                        {profile.trainingLevel && !catalogOptions?.trainingLevels.some((item) => item.value === profile.trainingLevel) ? <option value={profile.trainingLevel}>{profile.trainingLevel} (giá trị cũ)</option> : null}
                        {(catalogOptions?.trainingLevels ?? []).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                      </select>
                    </div>
                  </>
                ) : null}

                {profile.role === USER_ROLES.COACH ? (
                  <>
                    <div className="space-y-1.5">
                      <label htmlFor="prof-spec" className="scms-label">
                        Chuyên môn
                      </label>
                      <input
                        id="prof-spec"
                        name="coachSpecialties"
                        defaultValue={profile.coachSpecialties ?? ''}
                        className="scms-input"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="prof-cert" className="scms-label">
                        Chứng chỉ
                      </label>
                      <input
                        id="prof-cert"
                        name="coachCertifications"
                        defaultValue={profile.coachCertifications ?? ''}
                        className="scms-input"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="prof-exp" className="scms-label">
                        Số năm kinh nghiệm
                      </label>
                      <input
                        id="prof-exp"
                        name="coachExperienceYears"
                        type="number"
                        min="0"
                        defaultValue={profile.coachExperienceYears ?? ''}
                        className="scms-input tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                      <label htmlFor="prof-bio" className="scms-label">
                        Giới thiệu chuyên môn
                      </label>
                      <textarea
                        id="prof-bio"
                        name="coachBio"
                        rows={3}
                        defaultValue={profile.coachBio ?? ''}
                        className="scms-textarea"
                      />
                    </div>
                  </>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--scms-border)] pt-4 sm:col-span-2 lg:col-span-3">
                  <div className="min-w-0 flex-1">
                    {error !== null ? (
                      <ApiProblemAlert error={error} fallback="Không thể lưu hồ sơ cá nhân." />
                    ) : notice ? (
                      <AlertBanner variant="success" message={notice} />
                    ) : null}
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={saving}
                    leftIcon={<Save className="h-4 w-4" />}
                  >
                    Lưu hồ sơ
                  </Button>
                </div>
              </form>
            </SectionCard>
          ) : null}
        </>
      )}

      {isManager ? (
        <PackageFormModal
          open={packageModalOpen}
          onClose={() => {
            setPackageModalOpen(false);
            setEditingPackage(null);
            setPackageForm(createEmptyPackageForm());
          }}
          editingPackage={editingPackage}
          packageForm={packageForm}
          setPackageForm={setPackageForm}
          sports={sports}
          sportsLoading={sportsLoading}
          sportsError={sportsError}
          onRetrySports={loadSports}
          saving={saving}
          onSubmit={savePackage}
        />
      ) : null}

      <ModalDialog
        open={selectedPackage !== null}
        onClose={() => setSelectedPackage(null)}
        title={selectedPackage?.name ?? ''}
        subtitle={
          selectedPackage
            ? `${selectedPackage.id} · ${PACKAGE_TYPE_LABELS[selectedPackage.packageType] ?? selectedPackage.packageType}`
            : undefined
        }
        maxWidth="xl"
        footer={
          <Button variant="secondary" onClick={() => setSelectedPackage(null)}>
            Đóng
          </Button>
        }
      >
        {selectedPackage ? (
          <div className="space-y-5">
            {selectedPackage.tagline ? (
              <p className="text-sm font-semibold text-[var(--scms-accent-text)]">
                {selectedPackage.tagline}
              </p>
            ) : null}
            {selectedPackage.description ? (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--scms-text-secondary)]">
                {selectedPackage.description}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
              {selectedPackage.monthlyPrice !== null ? (
                <div>
                  <p className="text-[11px] font-bold tracking-wider text-[var(--scms-text-muted)] uppercase">
                    Theo tháng
                  </p>
                  <p className="font-display text-2xl font-extrabold text-[var(--scms-text)] tabular-nums">
                    {selectedPackage.monthlyPrice.toLocaleString('vi-VN')}₫
                  </p>
                </div>
              ) : null}
              {selectedPackage.yearlyPrice !== null ? (
                <div className="sm:border-l sm:border-[var(--scms-border)] sm:pl-4">
                  <p className="text-[11px] font-bold tracking-wider text-[var(--scms-text-muted)] uppercase">
                    Theo năm
                  </p>
                  <p className="font-display text-2xl font-extrabold text-[var(--scms-accent-text)] tabular-nums">
                    {selectedPackage.yearlyPrice.toLocaleString('vi-VN')}₫
                  </p>
                </div>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
                <h3 className="text-xs font-bold tracking-wider text-[var(--scms-text)] uppercase">
                  Quyền lợi & tính năng
                </h3>
                {selectedPackage.features.length > 0 ? (
                  <ul className="mt-3 space-y-2 text-sm text-[var(--scms-text-secondary)]">
                    {selectedPackage.features.map((feature) => (
                      <li key={feature.id} className="flex items-start gap-2">
                        {feature.isHighlighted ? (
                          <Sparkles
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--scms-accent-text)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--scms-accent-text)]"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={
                            feature.isHighlighted ? 'font-semibold text-[var(--scms-text)]' : ''
                          }
                        >
                          {feature.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-[var(--scms-text-muted)]">Chưa có thông tin.</p>
                )}
              </div>

              <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
                <h3 className="text-xs font-bold tracking-wider text-[var(--scms-text)] uppercase">
                  Benefits
                </h3>
                {selectedPackage.benefits.length > 0 ? (
                  <ul className="mt-3 space-y-2.5 text-sm text-[var(--scms-text-secondary)]">
                    {selectedPackage.benefits.map((benefit) => (
                      <li key={benefit.id}>
                        <span className="font-semibold text-[var(--scms-accent-text)]">
                          {benefit.type}:
                        </span>{' '}
                        {benefit.description}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-[var(--scms-text-muted)]">Chưa có thông tin.</p>
                )}
              </div>
            </div>

            {selectedPackage.sportIds.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[var(--scms-text-muted)]">
                  Bộ môn áp dụng:
                </span>
                {selectedPackage.sportIds.map((id) => (
                  <span
                    key={id}
                    className="rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--scms-accent-text)]"
                  >
                    {sports.find((sport) => sport.id === id)?.name ?? 'Bộ môn không còn hoạt động'}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </ModalDialog>

      <VnPayQrModal session={vnpaySession} onClose={() => setVnpaySession(null)} />
    </div>
  );
}
