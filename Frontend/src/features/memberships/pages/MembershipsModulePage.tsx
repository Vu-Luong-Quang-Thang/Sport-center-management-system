import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  TRAINING_GOAL_OPTIONS,
  TRAINING_LEVEL_OPTIONS,
  normalizeOptionValue,
} from '@/lib/trainingOptions';
import {
  ArrowUpCircle,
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
import {
  membershipApi,
  type PackageItem,
  type PackageWrite,
  type SportItem,
  type SubscriptionItem,
  type UpgradePreviewResponse,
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
  suspended: { label: 'Đang tạm ngưng', tone: 'sky' },
  cancelled: { label: 'Đã hủy', tone: 'rose' },
  expired: { label: 'Hết hạn', tone: 'slate' },
  upgraded: { label: 'Đã nâng cấp', tone: 'sky' },
};

const CHANGE_TYPE_LABELS: Record<string, string> = {
  new: 'Đăng ký mới',
  renew: 'Gia hạn',
  upgrade: 'Nâng cấp gói',
  downgrade: 'Hạ cấp gói',
};

const MONTHLY_QUANTITIES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const YEARLY_QUANTITIES = [1, 2, 3];

function getQuantityOptions(billingPeriod: 'monthly' | 'yearly'): number[] {
  return billingPeriod === 'yearly' ? YEARLY_QUANTITIES : MONTHLY_QUANTITIES;
}

function clampQuantity(billingPeriod: 'monthly' | 'yearly', quantity: number): number {
  const max = billingPeriod === 'yearly' ? 3 : 12;
  return Math.min(max, Math.max(1, Math.trunc(quantity || 1)));
}

function formatQuantityOptionLabel(billingPeriod: 'monthly' | 'yearly', qty: number): string {
  if (billingPeriod === 'yearly') return `${qty} năm`;
  if (qty >= 6) return `${qty} tháng (-10%)`;
  if (qty >= 3) return `${qty} tháng (-5%)`;
  return `${qty} tháng`;
}

function calculatePackageQuote(
  pkg: PackageItem,
  billingPeriod: 'monthly' | 'yearly',
  quantity: number,
) {
  const unitPrice = billingPeriod === 'yearly' ? pkg.yearlyPrice : pkg.monthlyPrice;
  if (unitPrice === null) return null;
  const qty = clampQuantity(billingPeriod, quantity);
  const gross = unitPrice * qty;
  const discountPct = billingPeriod === 'monthly' ? (qty >= 6 ? 10 : qty >= 3 ? 5 : 0) : 0;
  const discountAmount = Math.round((gross * discountPct) / 100);
  const net = gross - discountAmount;
  return { unitPrice, quantity: qty, gross, discountPct, discountAmount, net };
}

function getEffectiveMonthlyRate(pkg: PackageItem): number {
  if (pkg.monthlyPrice !== null) return pkg.monthlyPrice;
  if (pkg.yearlyPrice !== null) return pkg.yearlyPrice / 12;
  return 0;
}

function getUpgradeCandidates(sub: SubscriptionItem, allPackages: PackageItem[]): PackageItem[] {
  const currentPkg = allPackages.find((p) => p.id === sub.packageId) ?? null;
  return allPackages.filter((p) => {
    if (!p.isActive || p.id === sub.packageId) return false;
    if (!currentPkg) return true;
    if (typeof p.tierRank === 'number' && typeof currentPkg.tierRank === 'number' && p.tierRank !== currentPkg.tierRank) {
      return p.tierRank > currentPkg.tierRank;
    }
    return getEffectiveMonthlyRate(p) > getEffectiveMonthlyRate(currentPkg);
  });
}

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
  const isMember = role === USER_ROLES.MEMBER;
  const isCoach = role === USER_ROLES.COACH;
  const isReceptionist = role === USER_ROLES.RECEPTIONIST;

  const [activeTab, setActiveTab] = useState<TabKey>(isCoach ? 'profile' : 'packages');

  useEffect(() => {
    if (isCoach && activeTab !== 'profile') {
      setActiveTab('profile');
    } else if (!isMember && activeTab === 'subscriptions') {
      setActiveTab('packages');
    }
  }, [activeTab, isCoach, isMember]);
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

  const [packageBillingPeriods, setPackageBillingPeriods] = useState<
    Record<string, 'monthly' | 'yearly'>
  >({});
  const [packageQuantities, setPackageQuantities] = useState<Record<string, number>>({});
  const [renewalBillingPeriod, setRenewalBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [renewalQuantity, setRenewalQuantity] = useState<number>(1);
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [vnpaySession, setVnpaySession] = useState<VnPayQrSession | null>(null);
  const [payingSubId, setPayingSubId] = useState<string | null>(null);

  const [upgradeSourceSub, setUpgradeSourceSub] = useState<SubscriptionItem | null>(null);
  const [upgradeTargetPackageId, setUpgradeTargetPackageId] = useState<string>('');
  const [upgradeBillingPeriod, setUpgradeBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [upgradeQuantity, setUpgradeQuantity] = useState<number>(1);
  const [upgradePaymentMethod, setUpgradePaymentMethod] = useState<string>('bank_transfer');
  const [upgradePreview, setUpgradePreview] = useState<UpgradePreviewResponse | null>(null);
  const [upgradePreviewLoading, setUpgradePreviewLoading] = useState(false);
  const [upgradePreviewError, setUpgradePreviewError] = useState<unknown>(null);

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

  const getPackageBillingPeriod = (pkg: PackageItem): 'monthly' | 'yearly' => {
    const selected = packageBillingPeriods[pkg.id];
    if (selected === 'monthly' && pkg.monthlyPrice !== null) return 'monthly';
    if (selected === 'yearly' && pkg.yearlyPrice !== null) return 'yearly';
    if (pkg.monthlyPrice !== null) return 'monthly';
    return 'yearly';
  };

  const getPackageQuantity = (pkg: PackageItem, billing: 'monthly' | 'yearly'): number =>
    clampQuantity(billing, packageQuantities[pkg.id] ?? 1);

  const setPackageBillingPeriod = (pkgId: string, period: 'monthly' | 'yearly') => {
    setPackageBillingPeriods((cur) => ({ ...cur, [pkgId]: period }));
    setPackageQuantities((cur) => ({
      ...cur,
      [pkgId]: clampQuantity(period, cur[pkgId] ?? 1),
    }));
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
      const billing = getPackageBillingPeriod(pkg);
      const quantity = getPackageQuantity(pkg, billing);
      const created = await membershipApi.subscribe(pkg.id, billing, paymentMethod, quantity);
      await load();
      setActiveTab('subscriptions');
      setNotice(
        `Đã đăng ký gói ${pkg.name} (${formatQuantityOptionLabel(billing, quantity)}). Bạn có thể quét mã VNPay QR để kích hoạt gói ngay lập tức.`,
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

  const openUpgradeModal = (sub: SubscriptionItem) => {
    const candidates = getUpgradeCandidates(sub, packages);
    const defaultTarget = candidates[0] ?? null;
    const defaultPeriod: 'monthly' | 'yearly' =
      defaultTarget?.monthlyPrice !== null ? 'monthly' : 'yearly';
    setUpgradeSourceSub(sub);
    setUpgradeTargetPackageId(defaultTarget?.id ?? '');
    setUpgradeBillingPeriod(defaultPeriod);
    setUpgradeQuantity(1);
    setUpgradePaymentMethod(paymentMethod);
    setUpgradePreview(null);
    setUpgradePreviewError(null);
  };

  const closeUpgradeModal = () => {
    setUpgradeSourceSub(null);
    setUpgradePreview(null);
    setUpgradePreviewError(null);
  };

  useEffect(() => {
    if (!upgradeSourceSub || !upgradeTargetPackageId) {
      setUpgradePreview(null);
      setUpgradePreviewError(null);
      return;
    }
    let cancelled = false;
    setUpgradePreviewLoading(true);
    setUpgradePreviewError(null);
    membershipApi
      .previewUpgrade(upgradeSourceSub.id, {
        targetPackageId: upgradeTargetPackageId,
        billingPeriod: upgradeBillingPeriod,
        quantity: upgradeQuantity,
      })
      .then((res) => {
        if (!cancelled) setUpgradePreview(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setUpgradePreview(null);
          setUpgradePreviewError(err instanceof Error ? err : 'Không tính được chi phí nâng cấp.');
        }
      })
      .finally(() => {
        if (!cancelled) setUpgradePreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [upgradeSourceSub, upgradeTargetPackageId, upgradeBillingPeriod, upgradeQuantity]);

  const handleConfirmUpgrade = async () => {
    if (!upgradeSourceSub || !upgradeTargetPackageId || !upgradePreview) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const created = await membershipApi.upgradeSubscription(upgradeSourceSub.id, {
        targetPackageId: upgradeTargetPackageId,
        billingPeriod: upgradeBillingPeriod,
        quantity: upgradeQuantity,
        paymentMethod: upgradePaymentMethod,
      });
      const targetName = upgradePreview.targetPackageName;
      closeUpgradeModal();
      await load();
      setActiveTab('subscriptions');
      setNotice(
        `Đã tạo yêu cầu nâng cấp lên gói ${targetName}. Sau khi thanh toán hoàn tất, gói cũ sẽ tự động chuyển trạng thái Đã nâng cấp.`,
      );
      if (
        upgradePaymentMethod === 'bank_transfer' &&
        created.paymentStatus.toLowerCase() === 'pending' &&
        created.totalAmount > 0
      ) {
        await handlePaySubscriptionWithVnPay(created.id);
      }
    } catch (err) {
      setUpgradePreviewError(err instanceof Error ? err : 'Không thể tạo yêu cầu nâng cấp gói.');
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
      avatarUrl: nullable('avatarUrl'),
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
  const activeSportsCount = sports.filter((s) => s.isActive).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          isCoach
            ? 'Tài khoản Huấn luyện viên'
            : isMember
              ? 'Hội viên SmartGym · Gói tập'
              : isReceptionist
                ? 'Lễ tân · Tư vấn gói tập & Hồ sơ'
                : 'Quản lý Hội viên & Gói tập'
        }
        title={
          isCoach
            ? 'Hồ sơ cá nhân'
            : isMember
              ? 'Gói hội viên & Thẻ tập'
              : isReceptionist
                ? 'Bảng giá gói tập & Hồ sơ'
                : 'Hồ sơ và gói hội viên'
        }
        description={
          isCoach
            ? 'Cập nhật thông tin tài khoản, số điện thoại và hồ sơ cá nhân của huấn luyện viên.'
            : isMember
              ? 'Khám phá gói tập phù hợp mục tiêu, quản lý thẻ hội viên đang hiệu lực và cập nhật hồ sơ cá nhân.'
              : isReceptionist
                ? 'Tra cứu chi tiết các gói tập đang mở bán để tư vấn cho khách tại quầy và cập nhật hồ sơ cá nhân.'
                : 'Quản trị danh mục gói tập đang mở bán và cập nhật hồ sơ cá nhân.'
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
                label="Gói đang mở bán"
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
                        count: subscriptions.length,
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
                    const quantity = getPackageQuantity(pkg, billing);
                    const quote = calculatePackageQuote(pkg, billing, quantity);
                    const displayedPrice = quote?.unitPrice ?? null;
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
                                      onClick={() => setPackageBillingPeriod(pkg.id, 'monthly')}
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
                                      onClick={() => setPackageBillingPeriod(pkg.id, 'yearly')}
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

                              {quote !== null ? (
                                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                                  <label className="flex items-center gap-2 text-[11px] font-semibold text-white/75">
                                    <span>Số lượng chu kỳ:</span>
                                    <select
                                      aria-label={`Số lượng chu kỳ gói ${pkg.name}`}
                                      value={quantity}
                                      onChange={(e) =>
                                        setPackageQuantities((cur) => ({
                                          ...cur,
                                          [pkg.id]: Number(e.target.value),
                                        }))
                                      }
                                      className="h-7 rounded-[2px] border border-white/25 bg-black/50 px-2 text-xs font-bold text-white focus:border-[#D6FF68] focus:outline-none"
                                    >
                                      {getQuantityOptions(billing).map((qty) => (
                                        <option key={qty} value={qty} className="bg-[#0A0806] text-white">
                                          {formatQuantityOptionLabel(billing, qty)}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  {quantity > 1 ? (
                                    <div className="text-right tabular-nums">
                                      {quote.discountPct > 0 ? (
                                        <span className="mr-1.5 text-[11px] text-white/50 line-through">
                                          {quote.gross.toLocaleString('vi-VN')}₫
                                        </span>
                                      ) : null}
                                      <span className="text-sm font-extrabold text-[#D6FF68]">
                                        {quote.net.toLocaleString('vi-VN')}₫
                                      </span>
                                      {quote.discountPct > 0 ? (
                                        <span className="ml-1.5 rounded-[2px] bg-[#D6FF68] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0A0806]">
                                          -{quote.discountPct}%
                                        </span>
                                      ) : null}
                                    </div>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>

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
                                    onClick={() => setPackageBillingPeriod(pkg.id, 'monthly')}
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
                                    onClick={() => setPackageBillingPeriod(pkg.id, 'yearly')}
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

                            {quote !== null ? (
                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--scms-border)] pt-3">
                                <label className="flex items-center gap-2 text-[11px] font-semibold text-[var(--scms-text-secondary)]">
                                  <span>Số lượng chu kỳ:</span>
                                  <select
                                    aria-label={`Số lượng chu kỳ gói ${pkg.name}`}
                                    value={quantity}
                                    onChange={(e) =>
                                      setPackageQuantities((cur) => ({
                                        ...cur,
                                        [pkg.id]: Number(e.target.value),
                                      }))
                                    }
                                    className="h-7 rounded-[2px] border border-[var(--scms-border-strong)] bg-[var(--scms-surface)] px-2 text-xs font-bold text-[#0A0806] focus:border-[#0A0806] focus:outline-none"
                                  >
                                    {getQuantityOptions(billing).map((qty) => (
                                      <option key={qty} value={qty}>
                                        {formatQuantityOptionLabel(billing, qty)}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                {quantity > 1 ? (
                                  <div className="text-right tabular-nums">
                                    {quote.discountPct > 0 ? (
                                      <span className="mr-1.5 text-[11px] text-[var(--scms-text-muted)] line-through">
                                        {quote.gross.toLocaleString('vi-VN')}₫
                                      </span>
                                    ) : null}
                                    <span className="text-sm font-extrabold text-[#0A0806]">
                                      {quote.net.toLocaleString('vi-VN')}₫
                                    </span>
                                    {quote.discountPct > 0 ? (
                                      <span className="ml-1.5 rounded-[2px] bg-[#0A0806] px-1.5 py-0.5 text-[10px] font-extrabold text-[#D6FF68]">
                                        -{quote.discountPct}%
                                      </span>
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>
                            ) : null}
                          </div>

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
                    const quantity = getPackageQuantity(pkg, billing);
                    const quote = calculatePackageQuote(pkg, billing, quantity);
                    const displayedPrice = quote?.unitPrice ?? null;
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
              title="Subscription của tôi"
              subtitle="Theo dõi thời hạn hiệu lực, trạng thái thanh toán và thao tác gia hạn hoặc hủy gói."
            >
              {subscriptions.length === 0 ? (
                <EmptyState
                  icon={CreditCard}
                  title="Chưa có subscription nào"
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
                <div className="space-y-3">
                  {subscriptions.map((sub) => {
                    const status = sub.paymentStatus.toLowerCase();
                    const statusMeta = SUBSCRIPTION_STATUS_META[status] ?? {
                      label: sub.paymentStatus,
                      tone: 'slate' as StatusTone,
                    };
                    const canRenew = ['completed', 'expired'].includes(status);
                    const canUpgrade =
                      status === 'completed' &&
                      sub.endDate.slice(0, 10) >= today &&
                      getUpgradeCandidates(sub, packages).length > 0;
                    const canCancel =
                      ['pending', 'completed', 'suspended'].includes(status) &&
                      sub.endDate.slice(0, 10) >= today;
                    const isMemberActivePass = isMember && sub.isActive && status === 'completed';
                    const changeTypeLabel =
                      sub.changeType && sub.changeType !== 'new'
                        ? (CHANGE_TYPE_LABELS[sub.changeType] ?? sub.changeType)
                        : null;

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
                                  ? `${sub.quantity > 1 ? `${sub.quantity} năm` : 'Hàng năm'}`
                                  : sub.billingPeriod === 'monthly'
                                    ? `${sub.quantity > 1 ? `${sub.quantity} tháng` : 'Hàng tháng'}`
                                    : (sub.billingPeriod ?? '—')}
                              </span>
                              {changeTypeLabel ? (
                                <span className="rounded-[2px] border border-white/20 bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-[#D6FF68]">
                                  {changeTypeLabel}
                                </span>
                              ) : null}
                              {sub.creditApplied > 0 ? (
                                <span className="tabular-nums text-[#D6FF68]">
                                  Đã khấu trừ: {sub.creditApplied.toLocaleString('vi-VN')}₫
                                </span>
                              ) : null}
                              <span>Tự gia hạn: {sub.autoRenew ? 'Bật' : 'Tắt'}</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pl-2 sm:pl-0">
                            {canUpgrade ? (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => openUpgradeModal(sub)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-[#D6FF68] bg-transparent px-3 text-xs font-extrabold tracking-wider text-[#D6FF68] uppercase transition-colors hover:bg-[#D6FF68] hover:text-[#0A0806] disabled:opacity-55"
                              >
                                <ArrowUpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Nâng cấp gói
                              </button>
                            ) : null}

                            {canRenew ? (
                              <>
                                <select
                                  aria-label="Chu kỳ gia hạn"
                                  value={renewalBillingPeriod}
                                  onChange={(e) => {
                                    const nextPeriod = e.target.value as 'monthly' | 'yearly';
                                    setRenewalBillingPeriod(nextPeriod);
                                    setRenewalQuantity((q) => clampQuantity(nextPeriod, q));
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
                                  aria-label="Số lượng chu kỳ gia hạn"
                                  value={renewalQuantity}
                                  onChange={(e) => setRenewalQuantity(Number(e.target.value))}
                                  className="h-8 rounded-[2px] border border-white/25 bg-white/10 px-2 text-xs font-semibold text-white focus:border-[#D6FF68] focus:outline-none"
                                >
                                  {getQuantityOptions(renewalBillingPeriod).map((qty) => (
                                    <option
                                      key={qty}
                                      value={qty}
                                      className="bg-[#0A0806] text-white"
                                    >
                                      {formatQuantityOptionLabel(renewalBillingPeriod, qty)}
                                    </option>
                                  ))}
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
                                          renewalQuantity,
                                        ),
                                      'Đã gửi yêu cầu gia hạn subscription.',
                                    )
                                  }
                                  className="inline-flex h-8 items-center justify-center rounded-[2px] bg-[#D6FF68] px-3.5 text-xs font-extrabold tracking-wider text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] disabled:opacity-55"
                                >
                                  Gia hạn
                                </button>
                              </>
                            ) : null}

                            {canCancel ? (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => {
                                  if (window.confirm('Bạn muốn hủy subscription này?')) {
                                    void runAction(
                                      () => membershipApi.cancel(sub.id),
                                      'Đã hủy subscription.',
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
                                ? `${sub.quantity > 1 ? `${sub.quantity} năm` : 'Hàng năm'}`
                                : sub.billingPeriod === 'monthly'
                                  ? `${sub.quantity > 1 ? `${sub.quantity} tháng` : 'Hàng tháng'}`
                                  : (sub.billingPeriod ?? '—')}
                            </span>
                            {changeTypeLabel ? (
                              <span className="rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--scms-accent-text)]">
                                {changeTypeLabel}
                              </span>
                            ) : null}
                            {sub.creditApplied > 0 ? (
                              <span className="font-semibold text-[var(--scms-accent-text)] tabular-nums">
                                Đã khấu trừ: {sub.creditApplied.toLocaleString('vi-VN')}₫
                              </span>
                            ) : null}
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

                          {canUpgrade ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={saving}
                              leftIcon={<ArrowUpCircle className="h-3.5 w-3.5" />}
                              onClick={() => openUpgradeModal(sub)}
                            >
                              Nâng cấp gói
                            </Button>
                          ) : null}

                          {canRenew ? (
                            <>
                              <select
                                aria-label="Chu kỳ gia hạn"
                                value={renewalBillingPeriod}
                                onChange={(e) => {
                                  const nextPeriod = e.target.value as 'monthly' | 'yearly';
                                  setRenewalBillingPeriod(nextPeriod);
                                  setRenewalQuantity((q) => clampQuantity(nextPeriod, q));
                                }}
                                className="scms-select w-auto py-1.5 text-xs"
                              >
                                <option value="monthly">Theo tháng</option>
                                <option value="yearly">Theo năm</option>
                              </select>
                              <select
                                aria-label="Số lượng chu kỳ gia hạn"
                                value={renewalQuantity}
                                onChange={(e) => setRenewalQuantity(Number(e.target.value))}
                                className="scms-select w-auto py-1.5 text-xs"
                              >
                                {getQuantityOptions(renewalBillingPeriod).map((qty) => (
                                  <option key={qty} value={qty}>
                                    {formatQuantityOptionLabel(renewalBillingPeriod, qty)}
                                  </option>
                                ))}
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
                                        renewalQuantity,
                                      ),
                                    'Đã gửi yêu cầu gia hạn subscription.',
                                  )
                                }
                              >
                                Gia hạn
                              </Button>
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
                                  'Đã tạm ngưng subscription.',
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
                                  'Đã kích hoạt lại subscription.',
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
                                if (window.confirm('Bạn muốn hủy subscription này?')) {
                                  void runAction(
                                    () => membershipApi.cancel(sub.id),
                                    'Đã hủy subscription.',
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
                  })}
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
                  <input
                    id="prof-gender"
                    name="gender"
                    defaultValue={profile.gender ?? ''}
                    className="scms-input"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prof-avatar" className="scms-label">
                    Ảnh đại diện URL
                  </label>
                  <input
                    id="prof-avatar"
                    name="avatarUrl"
                    type="url"
                    defaultValue={profile.avatarUrl ?? ''}
                    className="scms-input"
                  />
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

                <div className="space-y-1.5 sm:col-span-2">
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
                        defaultValue={normalizeOptionValue(profile.trainingGoal, TRAINING_GOAL_OPTIONS)}
                        className="scms-select"
                      >
                        <option value="">-- Chọn mục tiêu tập luyện --</option>
                        {TRAINING_GOAL_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="prof-level" className="scms-label">
                        Trình độ
                      </label>
                      <select
                        id="prof-level"
                        name="trainingLevel"
                        defaultValue={normalizeOptionValue(profile.trainingLevel, TRAINING_LEVEL_OPTIONS)}
                        className="scms-select"
                      >
                        <option value="">-- Chọn trình độ --</option>
                        {TRAINING_LEVEL_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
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

                <div className="flex justify-end border-t border-[var(--scms-border)] pt-4 sm:col-span-2 lg:col-span-3">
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

      <ModalDialog
        open={upgradeSourceSub !== null}
        onClose={closeUpgradeModal}
        title="Nâng cấp gói tập"
        subtitle={
          upgradeSourceSub
            ? `Từ gói hiện tại: ${upgradeSourceSub.packageName ?? upgradeSourceSub.packageId ?? 'Gói hội viên'}`
            : undefined
        }
        maxWidth="xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={closeUpgradeModal} disabled={saving}>
              Hủy
            </Button>
            <Button
              variant="primary"
              loading={saving}
              disabled={saving || upgradePreviewLoading || upgradePreview === null}
              leftIcon={<ArrowUpCircle className="h-4 w-4" />}
              onClick={() => void handleConfirmUpgrade()}
            >
              Xác nhận nâng cấp
            </Button>
          </div>
        }
      >
        {upgradeSourceSub ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="upgrade-target-pkg" className="scms-label">
                  Chọn gói đích muốn nâng cấp
                </label>
                <select
                  id="upgrade-target-pkg"
                  value={upgradeTargetPackageId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setUpgradeTargetPackageId(nextId);
                    const targetPkg = activePackages.find((p) => p.id === nextId);
                    if (targetPkg) {
                      if (upgradeBillingPeriod === 'monthly' && targetPkg.monthlyPrice === null) {
                        setUpgradeBillingPeriod('yearly');
                        setUpgradeQuantity((q) => clampQuantity('yearly', q));
                      } else if (
                        upgradeBillingPeriod === 'yearly' &&
                        targetPkg.yearlyPrice === null
                      ) {
                        setUpgradeBillingPeriod('monthly');
                        setUpgradeQuantity((q) => clampQuantity('monthly', q));
                      }
                    }
                  }}
                  className="scms-select"
                >
                  {getUpgradeCandidates(upgradeSourceSub, packages).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.monthlyPrice !== null
                          ? ` — ${p.monthlyPrice.toLocaleString('vi-VN')}₫/tháng`
                          : ''}
                        {p.yearlyPrice !== null
                          ? ` · ${p.yearlyPrice.toLocaleString('vi-VN')}₫/năm`
                          : ''}
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="upgrade-billing-period" className="scms-label">
                  Chu kỳ thanh toán
                </label>
                <select
                  id="upgrade-billing-period"
                  value={upgradeBillingPeriod}
                  onChange={(e) => {
                    const nextPeriod = e.target.value as 'monthly' | 'yearly';
                    setUpgradeBillingPeriod(nextPeriod);
                    setUpgradeQuantity((q) => clampQuantity(nextPeriod, q));
                  }}
                  className="scms-select"
                >
                  {(() => {
                    const targetPkg = activePackages.find((p) => p.id === upgradeTargetPackageId);
                    return (
                      <>
                        {targetPkg?.monthlyPrice !== null ? (
                          <option value="monthly">Theo tháng</option>
                        ) : null}
                        {targetPkg?.yearlyPrice !== null ? (
                          <option value="yearly">Theo năm</option>
                        ) : null}
                      </>
                    );
                  })()}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="upgrade-quantity" className="scms-label">
                  Số lượng chu kỳ
                </label>
                <select
                  id="upgrade-quantity"
                  value={upgradeQuantity}
                  onChange={(e) => setUpgradeQuantity(Number(e.target.value))}
                  className="scms-select"
                >
                  {getQuantityOptions(upgradeBillingPeriod).map((qty) => (
                    <option key={qty} value={qty}>
                      {formatQuantityOptionLabel(upgradeBillingPeriod, qty)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="upgrade-payment-method" className="scms-label">
                  Phương thức thanh toán
                </label>
                <select
                  id="upgrade-payment-method"
                  value={upgradePaymentMethod}
                  onChange={(e) => setUpgradePaymentMethod(e.target.value)}
                  className="scms-select"
                >
                  <option value="bank_transfer">VNPay QR / Chuyển khoản</option>
                  <option value="cash">Tiền mặt tại quầy</option>
                </select>
              </div>
            </div>

            {upgradePreviewError !== null ? (
              <ApiProblemAlert
                error={upgradePreviewError}
                fallback="Không thể nâng cấp sang gói đã chọn."
              />
            ) : null}

            {upgradePreviewLoading ? (
              <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4 text-xs text-[var(--scms-text-muted)]">
                Đang tính toán khấu trừ theo tỷ lệ ngày còn lại...
              </div>
            ) : upgradePreview ? (
              <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
                <h4 className="text-xs font-extrabold tracking-wider text-[var(--scms-text)] uppercase">
                  Bảng tính khấu trừ nâng cấp (Proration)
                </h4>
                <p className="mt-1 text-xs text-[var(--scms-text-muted)]">
                  Gói cũ đã sử dụng{' '}
                  <strong className="text-[var(--scms-text)] tabular-nums">
                    {upgradePreview.usedDays}/{upgradePreview.totalDays} ngày
                  </strong>{' '}
                  (còn lại{' '}
                  <strong className="text-[var(--scms-accent-text)] tabular-nums">
                    {upgradePreview.remainingDays} ngày
                  </strong>
                  ).
                </p>

                <div className="mt-3 divide-y divide-[var(--scms-border)] text-sm">
                  <div className="flex items-center justify-between py-2">
                    <span className="text-[var(--scms-text-secondary)]">
                      Giá gói mới ({upgradePreview.targetPackageName} ×{' '}
                      {formatQuantityOptionLabel(
                        upgradePreview.billingPeriod === 'yearly' ? 'yearly' : 'monthly',
                        upgradePreview.quantity,
                      )}
                      )
                    </span>
                    <span className="font-semibold text-[var(--scms-text)] tabular-nums">
                      {upgradePreview.targetGrossAmount.toLocaleString('vi-VN')}₫
                    </span>
                  </div>
                  {upgradePreview.targetDiscountAmount > 0 ? (
                    <div className="flex items-center justify-between py-2">
                      <span className="text-[var(--scms-text-secondary)]">
                        Ưu đãi mua nhiều chu kỳ
                      </span>
                      <span className="font-semibold text-emerald-600 tabular-nums">
                        −{upgradePreview.targetDiscountAmount.toLocaleString('vi-VN')}₫
                      </span>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between py-2">
                    <span className="text-[var(--scms-text-secondary)]">
                      Giá trị còn lại gói cũ ({upgradePreview.originalAmount.toLocaleString('vi-VN')}
                      ₫ − {upgradePreview.usedValue.toLocaleString('vi-VN')}₫ đã dùng)
                    </span>
                    <span className="font-semibold text-emerald-600 tabular-nums">
                      −{upgradePreview.creditApplied.toLocaleString('vi-VN')}₫
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-3">
                    <span className="font-extrabold text-[var(--scms-text)]">
                      Tiền cần trả thêm
                    </span>
                    <span className="font-display text-2xl font-extrabold text-[var(--scms-accent-text)] tabular-nums">
                      {upgradePreview.amountDue.toLocaleString('vi-VN')}₫
                    </span>
                  </div>
                </div>

                <p className="mt-3 text-xs text-[var(--scms-text-muted)] tabular-nums">
                  Hiệu lực gói mới dự kiến: {upgradePreview.newStartDate.slice(0, 10)} →{' '}
                  {upgradePreview.newEndDate.slice(0, 10)}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </ModalDialog>

      <VnPayQrModal session={vnpaySession} onClose={() => setVnpaySession(null)} />
    </div>
  );
}
