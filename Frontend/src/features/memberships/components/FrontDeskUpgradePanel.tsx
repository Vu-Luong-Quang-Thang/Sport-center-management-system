import { useEffect, useMemo, useState } from 'react';
import { ArrowUpCircle, CheckCircle2, Search, UserCheck } from 'lucide-react';
import {
  AlertBanner,
  ApiProblemAlert,
  Button,
  SectionCard,
  SkeletonBlock,
  StatusBadge,
} from '@/components/ui';
import { paymentApi } from '@/features/payments/api/paymentApi';
import {
  membershipApi,
  type PackageItem,
  type SubscriptionItem,
  type SubscriptionUpgradeQuote,
  type UserProfile,
} from '../api/membershipApi';

interface FrontDeskUpgradePanelProps {
  packages: PackageItem[];
}

function getEffectiveMonthlyRate(pkg: PackageItem): number {
  if (pkg.monthlyPrice !== null) return pkg.monthlyPrice;
  if (pkg.yearlyPrice !== null) return pkg.yearlyPrice / 12;
  return 0;
}

function getHigherTierPackages(sub: SubscriptionItem, allPackages: PackageItem[]): PackageItem[] {
  const currentPkg = allPackages.find((p) => p.id === sub.packageId) ?? null;
  return allPackages.filter((p) => {
    if (!p.isActive || p.id === sub.packageId) return false;
    if (!currentPkg) return true;
    if (
      typeof p.tierRank === 'number' &&
      typeof currentPkg.tierRank === 'number' &&
      p.tierRank !== currentPkg.tierRank
    ) {
      return p.tierRank > currentPkg.tierRank;
    }
    return getEffectiveMonthlyRate(p) > getEffectiveMonthlyRate(currentPkg);
  });
}

const todayIso = new Date().toISOString().slice(0, 10);

export function FrontDeskUpgradePanel({ packages }: FrontDeskUpgradePanelProps) {
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');

  const [memberSubs, setMemberSubs] = useState<SubscriptionItem[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [selectedSubId, setSelectedSubId] = useState('');

  const [targetPackageId, setTargetPackageId] = useState('');
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [quantity, setQuantity] = useState<number>(1);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank_transfer'>('cash');
  const [collectImmediately, setCollectImmediately] = useState(true);

  const [preview, setPreview] = useState<SubscriptionUpgradeQuote | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<unknown>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingMembers(true);
    membershipApi
      .getUsers()
      .then((list) => {
        if (!active) return;
        const onlyMembers = list.filter(
          (u) => u.role.toLowerCase() === 'member' && u.isActive,
        );
        setMembers(onlyMembers);
      })
      .catch((err) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoadingMembers(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredMembers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        (m.memberCode?.toLowerCase().includes(q) ?? false) ||
        (m.phoneNumber?.toLowerCase().includes(q) ?? false) ||
        (m.email?.toLowerCase().includes(q) ?? false),
    );
  }, [members, searchTerm]);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) ?? null,
    [members, selectedMemberId],
  );

  // Load selected member's subscriptions
  useEffect(() => {
    if (!selectedMemberId) {
      setMemberSubs([]);
      setSelectedSubId('');
      return;
    }

    let active = true;
    setLoadingSubs(true);
    setError(null);
    membershipApi
      .getUserSubscriptions(selectedMemberId)
      .then((subs) => {
        if (!active) return;
        const eligible = subs.filter(
          (s) =>
            s.paymentStatus.toLowerCase() === 'completed' &&
            s.endDate.slice(0, 10) >= todayIso,
        );
        setMemberSubs(eligible);
        setSelectedSubId(eligible[0]?.id ?? '');
      })
      .catch((err) => {
        if (active) {
          setMemberSubs([]);
          setSelectedSubId('');
          setError(err);
        }
      })
      .finally(() => {
        if (active) setLoadingSubs(false);
      });

    return () => {
      active = false;
    };
  }, [selectedMemberId]);

  const selectedSub = useMemo(
    () => memberSubs.find((s) => s.id === selectedSubId) ?? null,
    [memberSubs, selectedSubId],
  );

  const candidatePackages = useMemo(
    () => (selectedSub ? getHigherTierPackages(selectedSub, packages) : []),
    [packages, selectedSub],
  );

  useEffect(() => {
    if (candidatePackages.length === 0) {
      setTargetPackageId('');
      return;
    }
    setTargetPackageId((prev) =>
      prev && candidatePackages.some((p) => p.id === prev) ? prev : candidatePackages[0].id,
    );
  }, [candidatePackages]);

  // Live upgrade proration preview
  useEffect(() => {
    if (!selectedSub || !targetPackageId) {
      setPreview(null);
      setPreviewError(null);
      return;
    }

    let active = true;
    setLoadingPreview(true);
    setPreviewError(null);
    membershipApi
      .previewUpgrade(selectedSub.id, targetPackageId, billingPeriod, paymentMethod, quantity)
      .then((res) => {
        if (active) setPreview(res);
      })
      .catch((err) => {
        if (active) {
          setPreview(null);
          setPreviewError(err);
        }
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });

    return () => {
      active = false;
    };
  }, [billingPeriod, paymentMethod, quantity, selectedSub, targetPackageId]);

  const quantityOptions = billingPeriod === 'yearly' ? [1, 2, 3] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const handleConfirmUpgrade = async () => {
    if (!selectedSub || !targetPackageId || !preview || !selectedMember) return;
    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const upgradedSub = await membershipApi.upgrade(
        selectedSub.id,
        targetPackageId,
        billingPeriod,
        paymentMethod,
        quantity,
      );

      const invoice = await paymentApi.createInvoice(upgradedSub.id);
      if (collectImmediately) {
        await paymentApi.collectInvoice(
          invoice.id,
          paymentMethod,
          `Nâng cấp gói tại quầy cho hội viên ${selectedMember.fullName}`,
        );
        setSuccessMessage(
          `Đã nâng cấp thành công cho ${selectedMember.fullName} lên ${preview.packageName} và thu ${preview.amountDue.toLocaleString('vi-VN')}₫ (${invoice.invoiceNumber}). Gói cũ đã tự động đóng.`,
        );
      } else {
        setSuccessMessage(
          `Đã tạo đơn nâng cấp và lập hóa đơn ${invoice.invoiceNumber} (${preview.amountDue.toLocaleString('vi-VN')}₫) ở trạng thái Chờ thanh toán cho ${selectedMember.fullName}.`,
        );
      }

      // Reload member's subscriptions
      const refreshed = await membershipApi.getUserSubscriptions(selectedMember.id);
      const eligible = refreshed.filter(
        (s) =>
          s.paymentStatus.toLowerCase() === 'completed' &&
          s.endDate.slice(0, 10) >= todayIso,
      );
      setMemberSubs(eligible);
      setSelectedSubId(eligible[0]?.id ?? '');
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
        {error !== null ? (
          <ApiProblemAlert error={error} fallback="Không thể xử lý nâng cấp gói tại quầy." />
        ) : null}
        {successMessage ? (
          <AlertBanner variant="success" title="Nâng cấp thành công" message={successMessage} />
        ) : null}

        <SectionCard
          title="1. Chọn hội viên cần nâng cấp"
          subtitle="Tìm nhanh theo tên, mã hội viên, số điện thoại hoặc email."
        >
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--scms-text-muted)]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm tên, mã MB/MEM, SĐT hoặc email hội viên..."
                className="scms-input pl-9"
              />
            </div>

            {loadingMembers ? (
              <div className="space-y-2">
                <SkeletonBlock className="h-12 w-full" />
                <SkeletonBlock className="h-12 w-full" />
              </div>
            ) : filteredMembers.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--scms-text-muted)]">
                Không tìm thấy hội viên nào phù hợp.
              </p>
            ) : (
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {filteredMembers.map((m) => {
                  const active = m.id === selectedMemberId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedMemberId(m.id);
                        setSuccessMessage(null);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-[var(--scms-radius-btn)] border px-3.5 py-2.5 text-left transition-colors ${
                        active
                          ? 'border-[var(--scms-accent-hover)] bg-[var(--scms-accent-bg)]'
                          : 'border-[var(--scms-border)] bg-[var(--scms-surface)] hover:bg-[var(--scms-surface-alt)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--scms-text)]">
                          {m.fullName}
                        </p>
                        <p className="truncate text-xs text-[var(--scms-text-muted)]">
                          {m.memberCode ?? '—'} · {m.phoneNumber ?? m.email ?? '—'}
                        </p>
                      </div>
                      {active ? (
                        <UserCheck className="h-4 w-4 shrink-0 text-[var(--scms-accent-text)]" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </SectionCard>

        {selectedMember ? (
          <SectionCard
            title="2. Cấu hình gói nâng cấp"
            subtitle={`Hội viên: ${selectedMember.fullName} (${selectedMember.memberCode ?? '—'})`}
          >
            {loadingSubs ? (
              <SkeletonBlock className="h-24 w-full" />
            ) : memberSubs.length === 0 ? (
              <AlertBanner
                variant="warning"
                message="Hội viên này hiện chưa có gói tập nào đang hiệu lực để nâng cấp."
              />
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="fdu-current-sub" className="scms-label">
                    Gói hiện tại đang hiệu lực
                  </label>
                  <select
                    id="fdu-current-sub"
                    value={selectedSubId}
                    onChange={(e) => setSelectedSubId(e.target.value)}
                    className="scms-select"
                  >
                    {memberSubs.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.packageName ?? sub.packageId} ({sub.startDate.slice(0, 10)} →{' '}
                        {sub.endDate.slice(0, 10)} · {sub.totalAmount.toLocaleString('vi-VN')}₫)
                      </option>
                    ))}
                  </select>
                </div>

                {candidatePackages.length === 0 ? (
                  <AlertBanner
                    variant="info"
                    message="Hội viên đang sử dụng gói cao nhất hiện có — không còn gói hạng cao hơn để nâng cấp."
                  />
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <label htmlFor="fdu-target-pkg" className="scms-label">
                        Gói đích muốn nâng cấp lên <span className="text-[var(--scms-danger)]">*</span>
                      </label>
                      <select
                        id="fdu-target-pkg"
                        value={targetPackageId}
                        onChange={(e) => setTargetPackageId(e.target.value)}
                        className="scms-select"
                      >
                        {candidatePackages.map((p) => (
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
                      <label htmlFor="fdu-billing" className="scms-label">
                        Chu kỳ mới
                      </label>
                      <select
                        id="fdu-billing"
                        value={billingPeriod}
                        onChange={(e) => {
                          const next = e.target.value as 'monthly' | 'yearly';
                          setBillingPeriod(next);
                          setQuantity((q) => Math.min(next === 'yearly' ? 3 : 12, Math.max(1, q)));
                        }}
                        className="scms-select"
                      >
                        <option value="monthly">Hàng tháng</option>
                        <option value="yearly">Hàng năm</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="fdu-quantity" className="scms-label">
                        Số lượng chu kỳ
                      </label>
                      <select
                        id="fdu-quantity"
                        value={quantity}
                        onChange={(e) => setQuantity(Number(e.target.value))}
                        className="scms-select"
                      >
                        {quantityOptions.map((qty) => (
                          <option key={qty} value={qty}>
                            {billingPeriod === 'yearly'
                              ? `${qty} năm`
                              : qty >= 6
                                ? `${qty} tháng (-10%)`
                                : qty >= 3
                                  ? `${qty} tháng (-5%)`
                                  : `${qty} tháng`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <label htmlFor="fdu-method" className="scms-label">
                        Phương thức thanh toán phần chênh lệch
                      </label>
                      <select
                        id="fdu-method"
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'bank_transfer')}
                        className="scms-select"
                      >
                        <option value="cash">Tiền mặt tại quầy</option>
                        <option value="bank_transfer">Chuyển khoản ngân hàng</option>
                      </select>
                    </div>

                    <label className="flex items-center gap-2.5 text-xs font-medium text-[var(--scms-text)] sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={collectImmediately}
                        onChange={(e) => setCollectImmediately(e.target.checked)}
                        className="h-4 w-4 rounded border-[var(--scms-border-strong)] accent-[var(--scms-accent)]"
                      />
                      <span>Thu tiền &amp; kích hoạt gói mới ngay tại quầy (khuyến nghị khi khách thanh toán trực tiếp)</span>
                    </label>
                  </div>
                )}
              </div>
            )}
          </SectionCard>
        ) : null}
      </div>

      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-20">
          <SectionCard
            title="Bảng tạm tính khấu trừ nâng cấp"
            subtitle="Hệ thống tự động khấu trừ giá trị số ngày chưa dùng của gói cũ."
          >
            {!selectedMember ? (
              <p className="py-6 text-center text-xs text-[var(--scms-text-muted)]">
                Chọn 1 hội viên ở cột bên trái để xem chi phí nâng cấp.
              </p>
            ) : loadingPreview ? (
              <div className="space-y-3">
                <SkeletonBlock className="h-6 w-2/3" />
                <SkeletonBlock className="h-16 w-full" />
                <SkeletonBlock className="h-10 w-full" />
              </div>
            ) : previewError !== null ? (
              <ApiProblemAlert error={previewError} fallback="Không tính được chi phí nâng cấp." />
            ) : preview ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--scms-text-muted)]">
                    {selectedSub?.packageName ?? selectedSub?.packageId ?? 'Gói hiện tại'} → {preview.packageName}
                  </span>
                  <StatusBadge label="Nâng cấp hợp lệ" tone="lime" />
                </div>

                <dl className="space-y-2 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--scms-text-muted)]">Tiền thực trả gói cũ</dt>
                    <dd className="font-semibold text-[var(--scms-text)] tabular-nums">
                      {preview.originalAmount.toLocaleString('vi-VN')}₫
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--scms-text-muted)]">
                      Đã sử dụng ({preview.usedDays}/{preview.totalDays} ngày)
                    </dt>
                    <dd className="font-semibold text-[var(--scms-text)] tabular-nums">
                      −{preview.usedValue.toLocaleString('vi-VN')}₫
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-[var(--scms-border)] pt-2">
                    <dt className="font-semibold text-[var(--scms-accent-text)]">
                      Giá trị còn lại được khấu trừ ({preview.remainingDays} ngày)
                    </dt>
                    <dd className="font-bold text-[var(--scms-accent-text)] tabular-nums">
                      −{preview.creditApplied.toLocaleString('vi-VN')}₫
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-[var(--scms-border)] pt-2">
                    <dt className="text-[var(--scms-text-muted)]">
                      Giá gốc gói mới ({preview.quantity}{' '}
                      {preview.billingPeriod === 'yearly' ? 'năm' : 'tháng'})
                    </dt>
                    <dd className="font-semibold text-[var(--scms-text)] tabular-nums">
                      {preview.grossPackagePrice.toLocaleString('vi-VN')}₫
                    </dd>
                  </div>
                  {preview.discountAmount > 0 ? (
                    <div className="flex justify-between gap-2 text-[11px] text-[var(--scms-accent-text)]">
                      <dt>Ưu đãi mua nhiều tháng (−{preview.discountPct}%)</dt>
                      <dd className="font-semibold tabular-nums">
                        −{preview.discountAmount.toLocaleString('vi-VN')}₫
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--scms-text-muted)]">Giá gói mới sau ưu đãi</dt>
                    <dd className="font-semibold text-[var(--scms-text)] tabular-nums">
                      {preview.newPackagePrice.toLocaleString('vi-VN')}₫
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-t border-[var(--scms-border)] pt-3">
                    <dt className="text-sm font-bold text-[var(--scms-text)]">Số tiền cần thu thêm</dt>
                    <dd className="font-display text-2xl font-extrabold text-[var(--scms-accent-text)] tabular-nums">
                      {preview.amountDue.toLocaleString('vi-VN')}₫
                    </dd>
                  </div>
                </dl>

                <p className="text-[11px] text-[var(--scms-text-muted)]">
                  Hiệu lực gói mới: <strong>{preview.startDate.slice(0, 10)}</strong> →{' '}
                  <strong>{preview.endDate.slice(0, 10)}</strong>.
                </p>

                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  loading={submitting}
                  disabled={submitting || !preview}
                  onClick={() => void handleConfirmUpgrade()}
                  leftIcon={
                    collectImmediately ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <ArrowUpCircle className="h-4 w-4" />
                    )
                  }
                >
                  {collectImmediately
                    ? 'Xác nhận nâng cấp & thu tiền ngay'
                    : 'Tạo hóa đơn nâng cấp (Chờ thu)'}
                </Button>
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-[var(--scms-text-muted)]">
                Hội viên chưa có gói phù hợp để tính chi phí nâng cấp.
              </p>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

