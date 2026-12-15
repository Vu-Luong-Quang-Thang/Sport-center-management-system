import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { ApiProblemAlert, Button } from '@/components/ui';
import { apiClient } from '@/lib/apiClient';
import {
  membershipApi,
  type PackageItem,
  type SubscriptionItem,
} from '@/features/memberships/api/membershipApi';
import { paymentApi } from '../api/paymentApi';
import { createVnPayQrSessionForSubscription, type VnPayQrSession } from './VnPayQrModal';
import { formatVnd, type PaymentMethod } from '../types/payment';

interface PackageCheckoutWizardProps {
  onOpenVnPayModal: (session: VnPayQrSession) => void;
  onCompleted: (message: string) => Promise<void> | void;
}

type WizardStep = 1 | 2 | 3;

const PACKAGE_TYPE_LABELS: Record<string, string> = {
  sport: '1 Bộ môn',
  multi_sport: 'Đa bộ môn',
  all_access: 'Toàn hệ thống',
};

export function PackageCheckoutWizard({
  onOpenVnPayModal,
  onCompleted,
}: PackageCheckoutWizardProps) {
  const [expanded, setExpanded] = useState(false);
  const [step, setStep] = useState<WizardStep>(1);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [mySubscriptions, setMySubscriptions] = useState<SubscriptionItem[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [quantity, setQuantity] = useState<number>(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!expanded) {
      return;
    }

    let cancelled = false;
    setLoadingPackages(true);
    setError(null);

    void Promise.all([membershipApi.getPackages(), membershipApi.getMySubscriptions()])
      .then(([list, subs]) => {
        if (cancelled) return;
        const active = list.filter((p) => p.isActive);
        setPackages(active);
        setMySubscriptions(subs);
        if (active.length > 0 && !selectedPackageId) {
          setSelectedPackageId(active[0].id);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoadingPackages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [expanded, packages.length, selectedPackageId]);

  const selectedPackage = useMemo(
    () => packages.find((p) => p.id === selectedPackageId) ?? null,
    [packages, selectedPackageId],
  );

  const blockingSub = useMemo(() => {
    const pending = mySubscriptions.find((s) => s.paymentStatus.toLowerCase() === 'pending');
    if (pending) return { kind: 'pending' as const, sub: pending };
    const active = mySubscriptions.find(
      (s) => s.isActive && s.paymentStatus.toLowerCase() === 'completed',
    );
    if (active) return { kind: 'active' as const, sub: active };
    return null;
  }, [mySubscriptions]);

  const canChooseMonthly = (selectedPackage?.monthlyPrice ?? 0) > 0;
  const canChooseYearly = (selectedPackage?.yearlyPrice ?? 0) > 0;

  useEffect(() => {
    if (!selectedPackage) return;
    if (billingPeriod === 'monthly' && !canChooseMonthly && canChooseYearly) {
      setBillingPeriod('yearly');
      setQuantity(1);
    } else if (billingPeriod === 'yearly' && !canChooseYearly && canChooseMonthly) {
      setBillingPeriod('monthly');
      setQuantity(1);
    }
  }, [billingPeriod, canChooseMonthly, canChooseYearly, selectedPackage]);

  const unitPrice = useMemo(() => {
    if (!selectedPackage) return 0;
    return billingPeriod === 'yearly'
      ? (selectedPackage.yearlyPrice ?? 0)
      : (selectedPackage.monthlyPrice ?? 0);
  }, [billingPeriod, selectedPackage]);

  const grossTotal = unitPrice * quantity;
  const discountPct =
    billingPeriod === 'monthly'
      ? quantity >= 6
        ? 10
        : quantity >= 3
          ? 5
          : 0
      : 0;
  const discountAmount = Math.round((grossTotal * discountPct) / 100);
  const estimatedTotal = grossTotal - discountAmount;
  const maxQty = billingPeriod === 'yearly' ? 3 : 12;

  const handleSelectPackage = (pkg: PackageItem) => {
    setSelectedPackageId(pkg.id);
    if ((pkg.monthlyPrice ?? 0) > 0) {
      setBillingPeriod('monthly');
    } else if ((pkg.yearlyPrice ?? 0) > 0) {
      setBillingPeriod('yearly');
    }
    setQuantity(1);
    setError(null);
  };

  const handleConfirmAndPay = async () => {
    if (!selectedPackage) return;
    setSubmitting(true);
    setError(null);
    try {
      const sub = await apiClient.post<SubscriptionItem>('/api/subscriptions', {
        packageId: selectedPackage.id,
        billingPeriod,
        paymentMethod,
        quantity,
      });

      if (paymentMethod === 'bank_transfer') {
        const session = await createVnPayQrSessionForSubscription(sub.id);
        onOpenVnPayModal(session);
        await onCompleted(
          `Đã tạo đăng ký gói ${selectedPackage.name} (${billingPeriod === 'yearly' ? `${quantity} năm` : `${quantity} tháng`}) và mở mã QR VNPay.`,
        );
      } else {
        const invoice = await paymentApi.createInvoice(sub.id);
        await onCompleted(
          `Đã lập hóa đơn ${invoice.invoiceNumber} (${formatVnd(invoice.totalAmount)}). Vui lòng thanh toán tiền mặt tại quầy lễ tân.`,
        );
      }

      setStep(1);
      setExpanded(false);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-[var(--scms-radius-card)] border border-[var(--scms-border-strong)] bg-[var(--scms-surface)]">
      {/* Toggle Header */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-4 bg-[#14110E] px-5 py-4 text-left text-white transition-colors hover:bg-[#1D1915]"
        aria-expanded={expanded}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] bg-[#D6FF68] text-[#0A0806]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-bold tracking-widest text-[#D6FF68] uppercase">
              Đăng ký gói tập nhanh · 3 bước
            </p>
            <h2 className="text-sm font-extrabold tracking-tight text-white sm:text-base">
              Giới thiệu gói → Chọn chu kỳ &amp; số lượng → Thanh toán VNPay QR
            </h2>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--scms-radius-btn)] border border-[#443F3A] bg-[#1F1B17] px-3 py-1.5 text-xs font-bold text-[#D6FF68]">
          {expanded ? 'Thu gọn' : 'Mở quy trình'}
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      {expanded ? (
        <div className="space-y-5 p-5 sm:p-6">
          {blockingSub ? (
            <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] p-4 text-sm text-[var(--scms-warn-text)]">
              {blockingSub.kind === 'pending' ? (
                <p>
                  Bạn đang có đơn đăng ký gói{' '}
                  <strong>{blockingSub.sub.packageName ?? blockingSub.sub.packageId}</strong> chờ
                  thanh toán. Vui lòng hoàn tất thanh toán hoặc hủy đơn chờ trong mục{' '}
                  <strong>Gói tập → Gói tập của tôi</strong> trước khi đăng ký gói mới.
                </p>
              ) : (
                <p>
                  Bạn đang sử dụng gói{' '}
                  <strong>{blockingSub.sub.packageName ?? blockingSub.sub.packageId}</strong> (hiệu
                  lực đến <strong>{blockingSub.sub.endDate.slice(0, 10)}</strong>). Mỗi hội viên chỉ
                  sử dụng 1 gói tại một thời điểm — vui lòng vào{' '}
                  <strong>Gói tập → Gói tập của tôi</strong> để <strong>Gia hạn</strong> hoặc{' '}
                  <strong>Nâng cấp gói</strong>.
                </p>
              )}
            </div>
          ) : null}

          {!blockingSub ? (
            <>
          {/* Stepper Indicator */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                [1, '1. Giới thiệu gói'],
                [2, '2. Chu kỳ & số lượng'],
                [3, '3. Thanh toán'],
              ] as const
            ).map(([s, label]) => {
              const isActive = step === s;
              const isDone = step > s;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={s > 1 && !selectedPackage}
                  onClick={() => setStep(s)}
                  className={`flex items-center justify-center gap-2 rounded-[var(--scms-radius-btn)] border px-3 py-2 text-xs font-bold transition-colors disabled:opacity-45 ${
                    isActive
                      ? 'border-[#0A0806] bg-[#0A0806] text-[#D6FF68]'
                      : isDone
                        ? 'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-accent-text)]'
                        : 'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-muted)]'
                  }`}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" /> : null}
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {error ? (
            <ApiProblemAlert error={error} fallback="Không thể xử lý bước đăng ký gói tập." />
          ) : null}

          {/* STEP 1: Package Showcase */}
          {step === 1 ? (
            <div className="space-y-4">
              {loadingPackages ? (
                <div className="py-8 text-center text-sm text-[var(--scms-text-muted)]">
                  Đang tải danh sách gói hội viên...
                </div>
              ) : packages.length === 0 ? (
                <div className="rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] p-6 text-center text-sm text-[var(--scms-text-muted)]">
                  Hiện chưa có gói tập nào đang mở bán.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {packages.map((pkg) => {
                    const isSelected = pkg.id === selectedPackageId;
                    return (
                      <div
                        key={pkg.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectPackage(pkg)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectPackage(pkg);
                          }
                        }}
                        className={`flex cursor-pointer flex-col justify-between rounded-[var(--scms-radius-card)] border p-4 transition-all ${
                          isSelected
                            ? 'border-[#0A0806] bg-[#0A0806] text-white ring-2 ring-[#D6FF68]'
                            : 'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text)] hover:border-[var(--scms-border-strong)]'
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-[var(--scms-radius-btn)] px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                                isSelected
                                  ? 'bg-[#D6FF68] text-[#0A0806]'
                                  : 'border border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text-muted)]'
                              }`}
                            >
                              <Layers className="h-3 w-3" />
                              {PACKAGE_TYPE_LABELS[pkg.packageType] ?? pkg.packageType}
                            </span>
                            {isSelected ? (
                              <span className="text-[11px] font-bold text-[#D6FF68]">Đã chọn</span>
                            ) : null}
                          </div>

                          <div>
                            <h3 className="font-display text-lg font-extrabold tracking-tight uppercase">
                              {pkg.name}
                            </h3>
                            {pkg.tagline ? (
                              <p
                                className={`mt-0.5 text-xs ${
                                  isSelected ? 'text-[#D5D0C5]' : 'text-[var(--scms-text-muted)]'
                                }`}
                              >
                                {pkg.tagline}
                              </p>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pt-1">
                            {pkg.monthlyPrice ? (
                              <span
                                className={`text-base font-extrabold tabular-nums ${
                                  isSelected ? 'text-[#D6FF68]' : 'text-[var(--scms-accent-text)]'
                                }`}
                              >
                                {formatVnd(pkg.monthlyPrice)}
                                <span className="text-[11px] font-medium opacity-80">/tháng</span>
                              </span>
                            ) : null}
                            {pkg.yearlyPrice ? (
                              <span
                                className={`text-xs font-semibold tabular-nums ${
                                  isSelected ? 'text-[#D5D0C5]' : 'text-[var(--scms-text-secondary)]'
                                }`}
                              >
                                {formatVnd(pkg.yearlyPrice)}/năm
                              </span>
                            ) : null}
                          </div>

                          {pkg.features.length > 0 ? (
                            <ul className="space-y-1 border-t border-current/10 pt-2.5 text-xs">
                              {pkg.features.slice(0, 3).map((feat) => (
                                <li key={feat.id} className="flex items-start gap-1.5">
                                  <Check
                                    className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                      isSelected ? 'text-[#D6FF68]' : 'text-[var(--scms-accent-text)]'
                                    }`}
                                  />
                                  <span className="line-clamp-1">{feat.text}</span>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-end">
                <Button
                  variant="primary"
                  disabled={!selectedPackage}
                  onClick={() => setStep(2)}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Tiếp tục: Chọn chu kỳ &amp; số lượng
                </Button>
              </div>
            </div>
          ) : null}

          {/* STEP 2: Cycle, Quantity & Payment Method */}
          {step === 2 && selectedPackage ? (
            <div className="space-y-5">
              <div className="grid gap-4 lg:grid-cols-2">
                {/* Billing Cycle */}
                <div className="space-y-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
                  <p className="text-xs font-bold tracking-wider text-[var(--scms-text-muted)] uppercase">
                    Chu kỳ thanh toán — {selectedPackage.name}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={!canChooseMonthly}
                      onClick={() => {
                        setBillingPeriod('monthly');
                        setQuantity(1);
                      }}
                      className={`rounded-[var(--scms-radius-btn)] border p-3 text-left transition-colors disabled:opacity-40 ${
                        billingPeriod === 'monthly'
                          ? 'border-[#0A0806] bg-[#0A0806] text-white'
                          : 'border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text)]'
                      }`}
                    >
                      <p className="text-xs font-bold">Theo tháng</p>
                      <p
                        className={`mt-1 text-sm font-extrabold tabular-nums ${
                          billingPeriod === 'monthly' ? 'text-[#D6FF68]' : 'text-[var(--scms-accent-text)]'
                        }`}
                      >
                        {selectedPackage.monthlyPrice ? formatVnd(selectedPackage.monthlyPrice) : '—'}
                      </p>
                    </button>
                    <button
                      type="button"
                      disabled={!canChooseYearly}
                      onClick={() => {
                        setBillingPeriod('yearly');
                        setQuantity(1);
                      }}
                      className={`rounded-[var(--scms-radius-btn)] border p-3 text-left transition-colors disabled:opacity-40 ${
                        billingPeriod === 'yearly'
                          ? 'border-[#0A0806] bg-[#0A0806] text-white'
                          : 'border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text)]'
                      }`}
                    >
                      <p className="text-xs font-bold">Gói năm (12 tháng)</p>
                      <p
                        className={`mt-1 text-sm font-extrabold tabular-nums ${
                          billingPeriod === 'yearly' ? 'text-[#D6FF68]' : 'text-[var(--scms-accent-text)]'
                        }`}
                      >
                        {selectedPackage.yearlyPrice ? formatVnd(selectedPackage.yearlyPrice) : '—'}
                      </p>
                    </button>
                  </div>

                  {/* Quantity */}
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--scms-text-secondary)]">
                        Số lượng ({billingPeriod === 'yearly' ? 'năm' : 'tháng'})
                      </span>
                      <span className="font-bold text-[var(--scms-text)] tabular-nums">
                        {quantity} {billingPeriod === 'yearly' ? 'năm' : 'tháng'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(billingPeriod === 'yearly' ? [1, 2, 3] : [1, 3, 6, 12]).map((presetQty) => (
                        <button
                          key={presetQty}
                          type="button"
                          onClick={() => setQuantity(presetQty)}
                          className={`rounded-[var(--scms-radius-btn)] border px-3 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                            quantity === presetQty
                              ? 'border-[#0A0806] bg-[#0A0806] text-[#D6FF68]'
                              : 'border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text-secondary)] hover:border-[var(--scms-border-strong)]'
                          }`}
                        >
                          {presetQty} {billingPeriod === 'yearly' ? 'năm' : 'tháng'}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        max={maxQty}
                        value={quantity}
                        onChange={(e) => {
                          const parsed = Number.parseInt(e.target.value, 10);
                          if (!Number.isNaN(parsed)) {
                            setQuantity(Math.min(maxQty, Math.max(1, parsed)));
                          }
                        }}
                        aria-label="Nhập số lượng chu kỳ"
                        className="scms-input h-8 w-20 text-center text-xs font-bold tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Payment Method & Estimate */}
                <div className="flex flex-col justify-between space-y-4 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold tracking-wider text-[var(--scms-text-muted)] uppercase">
                      Phương thức thanh toán
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('bank_transfer')}
                        className={`flex items-center gap-2 rounded-[var(--scms-radius-btn)] border p-3 text-left text-xs font-bold transition-colors ${
                          paymentMethod === 'bank_transfer'
                            ? 'border-[#0A0806] bg-[#0A0806] text-[#D6FF68]'
                            : 'border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text)]'
                        }`}
                      >
                        <QrCode className="h-4 w-4 shrink-0" />
                        <span>VNPay QR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('cash')}
                        className={`flex items-center gap-2 rounded-[var(--scms-radius-btn)] border p-3 text-left text-xs font-bold transition-colors ${
                          paymentMethod === 'cash'
                            ? 'border-[#0A0806] bg-[#0A0806] text-[#D6FF68]'
                            : 'border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text)]'
                        }`}
                      >
                        <Banknote className="h-4 w-4 shrink-0" />
                        <span>Tiền mặt tại quầy</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between border-t border-[var(--scms-border)] pt-3">
                    <span className="text-xs font-semibold text-[var(--scms-text-secondary)]">
                      Tạm tính ({formatVnd(unitPrice)} × {quantity})
                    </span>
                    <span className="font-display text-2xl font-extrabold text-[var(--scms-text)] tabular-nums">
                      {formatVnd(estimatedTotal)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setStep(1)}
                  leftIcon={<ArrowLeft className="h-4 w-4" />}
                >
                  Quay lại chọn gói
                </Button>
                <Button
                  variant="primary"
                  onClick={() => setStep(3)}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Tiếp tục: Xác nhận thanh toán
                </Button>
              </div>
            </div>
          ) : null}

          {/* STEP 3: Confirm & Launch Payment */}
          {step === 3 && selectedPackage ? (
            <div className="space-y-4">
              <div className="rounded-[var(--scms-radius-card)] border border-[#0A0806] bg-[#0A0806] p-5 text-white">
                <p className="text-[11px] font-bold tracking-widest text-[#D6FF68] uppercase">
                  Xác nhận đơn đăng ký gói tập
                </p>
                <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <span className="text-xs text-[#A39E93]">Gói đã chọn</span>
                    <p className="mt-0.5 font-bold text-white">{selectedPackage.name}</p>
                  </div>
                  <div>
                    <span className="text-xs text-[#A39E93]">Chu kỳ &amp; số lượng</span>
                    <p className="mt-0.5 font-bold text-white tabular-nums">
                      {billingPeriod === 'yearly'
                        ? `Gói năm × ${quantity} (${quantity * 12} tháng)`
                        : `Gói tháng × ${quantity} tháng`}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-[#A39E93]">Phương thức</span>
                    <p className="mt-0.5 font-bold text-white">
                      {paymentMethod === 'bank_transfer'
                        ? 'Thanh toán trực tuyến VNPay QR'
                        : 'Tiền mặt tại quầy lễ tân'}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-[#A39E93]">Tổng thanh toán</span>
                    <p className="font-display mt-0.5 text-2xl font-extrabold text-[#D6FF68] tabular-nums">
                      {formatVnd(estimatedTotal)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => setStep(2)}
                  leftIcon={<ArrowLeft className="h-4 w-4" />}
                >
                  Chỉnh chu kỳ / số lượng
                </Button>
                <Button
                  variant="primary"
                  loading={submitting}
                  onClick={() => void handleConfirmAndPay()}
                  leftIcon={
                    paymentMethod === 'bank_transfer' ? (
                      <QrCode className="h-4 w-4" />
                    ) : (
                      <Banknote className="h-4 w-4" />
                    )
                  }
                >
                  {paymentMethod === 'bank_transfer'
                    ? 'Tạo hóa đơn & Mở VNPay QR'
                    : 'Xác nhận đăng ký & Lập hóa đơn'}
                </Button>
              </div>
            </div>
          ) : null}
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
