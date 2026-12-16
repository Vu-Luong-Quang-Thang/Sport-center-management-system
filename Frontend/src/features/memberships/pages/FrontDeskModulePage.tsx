import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowUpCircle,
  Check,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {
  ApiProblemAlert,
  Button,
  PageHeader,
  SectionCard,
  SkeletonBlock,
  StatusBadge,
} from '@/components/ui';
import {
  membershipApi,
  type FrontDeskRegistrationResult,
  type PackageItem,
} from '../api/membershipApi';
import { FrontDeskUpgradePanel } from '../components/FrontDeskUpgradePanel';

export function FrontDeskModulePage() {
  const [activeTab, setActiveTab] = useState<'register' | 'upgrade'>('register');
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<FrontDeskRegistrationResult | null>(null);

  useEffect(() => {
    membershipApi
      .getPackages()
      .then((items) => {
        setPackages(items);
        if (items.length > 0) {
          setSelectedPackageId(items[0].id);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err : 'Không tải được danh sách gói tập.');
      })
      .finally(() => setLoadingPackages(false));
  }, []);

  const selectedPackage = packages.find((p) => p.id === selectedPackageId) ?? null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setResult(null);
    setSubmitting(true);
    const formElement = event.currentTarget;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim();
    try {
      const registered = await membershipApi.registerAtFrontDesk({
        fullName: value('fullName'),
        email: value('email'),
        phoneNumber: value('phoneNumber'),
        dateOfBirth: value('dateOfBirth') || null,
        gender: value('gender') || null,
        emergencyContact: value('emergencyContact') || null,
        address: value('address') || null,
        packageId: value('packageId'),
        billingPeriod: value('billingPeriod') as 'monthly' | 'yearly',
        quantity: Number(value('quantity')) || 1,
        paymentMethod: value('paymentMethod') as 'cash' | 'bank_transfer',
      });
      setResult(registered);
      formElement.reset();
      if (packages.length > 0) {
        setSelectedPackageId(packages[0].id);
      }
      setBillingPeriod('monthly');
      setQuantity(1);
    } catch (err) {
      setError(err instanceof Error ? err : 'Không thể đăng ký hội viên tại quầy.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewPrice =
    selectedPackage !== null
      ? billingPeriod === 'yearly'
        ? selectedPackage.yearlyPrice
        : selectedPackage.monthlyPrice
      : null;
  const discountPct = billingPeriod === 'monthly' ? (quantity >= 6 ? 10 : quantity >= 3 ? 5 : 0) : 0;
  const totalPrice = previewPrice === null ? null : Math.round(previewPrice * quantity * (1 - discountPct / 100));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Đăng ký & Nâng cấp tại quầy"
        title={activeTab === 'register' ? 'Đăng ký hội viên tại quầy' : 'Nâng cấp gói tập tại quầy'}
        description={
          activeTab === 'register'
            ? 'Tạo tài khoản hội viên và kích hoạt gói tập đồng bộ ngay trong một thao tác duy nhất. Không phát sinh mật khẩu mặc định.'
            : 'Tra cứu hội viên đang có gói hiệu lực, xem trước mức khấu trừ theo ngày còn lại và hoàn tất nâng cấp gói ngay tại quầy.'
        }
      />

      <div
        role="tablist"
        aria-label="Nghiệp vụ quầy lễ tân"
        className="inline-flex flex-wrap gap-1 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'register'}
          onClick={() => setActiveTab('register')}
          className={`inline-flex items-center gap-2 rounded-[var(--scms-radius-btn)] px-4 py-2 text-xs transition-colors ${activeTab === 'register'
              ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
              : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface)] hover:text-[var(--scms-text)]'
            }`}
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Đăng ký hội viên mới
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'upgrade'}
          onClick={() => setActiveTab('upgrade')}
          className={`inline-flex items-center gap-2 rounded-[var(--scms-radius-btn)] px-4 py-2 text-xs transition-colors ${activeTab === 'upgrade'
              ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
              : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface)] hover:text-[var(--scms-text)]'
            }`}
        >
          <ArrowUpCircle className="h-4 w-4" aria-hidden="true" />
          Nâng cấp gói tại quầy
        </button>
      </div>

      {activeTab === 'upgrade' ? (
        <FrontDeskUpgradePanel packages={packages} />
      ) : (
        <>

          {error !== null ? (
            <ApiProblemAlert error={error} fallback="Không thể hoàn tất đăng ký tại quầy." />
          ) : null}

          {result ? (
            <section
              aria-live="polite"
              className="relative overflow-hidden rounded-[var(--scms-radius-card)] border border-[var(--scms-success-border)] bg-[var(--scms-surface)] p-6 shadow-[var(--scms-shadow-card)]"
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1 bg-[var(--scms-accent)]"
              />
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] border border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] text-[var(--scms-success-text)]">
                    <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-extrabold text-[var(--scms-text)]">
                        Đăng ký thành công
                      </h2>
                      <StatusBadge
                        label={
                          result.subscription.paymentStatus.toLowerCase() === 'completed'
                            ? 'Đã thanh toán'
                            : result.subscription.paymentStatus.toLowerCase() === 'pending'
                              ? 'Chờ thanh toán'
                              : result.subscription.paymentStatus
                        }
                        tone={
                          result.subscription.paymentStatus.toLowerCase() === 'completed'
                            ? 'lime'
                            : 'amber'
                        }
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--scms-text-secondary)]">
                      <span>
                        Hội viên:{' '}
                        <strong className="font-bold text-[var(--scms-text)]">{result.fullName}</strong>
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <span>Mã hội viên:</span>
                        <strong className="inline-flex items-center rounded-[var(--scms-radius-btn)] bg-[#0A0806] px-3 py-1 font-mono text-sm font-extrabold tracking-wider text-[#D6FF68]">
                          {result.memberCode}
                        </strong>
                      </span>
                    </div>

                    <p className="text-sm text-[var(--scms-text-secondary)]">
                      Gói:{' '}
                      <strong className="font-bold text-[var(--scms-text)]">
                        {result.subscription.packageName ?? result.subscription.packageId}
                      </strong>{' '}
                      · Tổng tiền:{' '}
                      <strong className="font-bold text-[var(--scms-accent-text)] tabular-nums">
                        {result.subscription.totalAmount.toLocaleString('vi-VN')}₫
                      </strong>
                    </p>

                    <p className="pt-1 text-xs leading-relaxed text-[var(--scms-text-muted)]">
                      Tài khoản được tạo không có mật khẩu mặc định. Hướng dẫn hội viên sử dụng chức
                      năng <strong className="text-[var(--scms-text)]">Quên mật khẩu</strong> với email
                      đã đăng ký để thiết lập mật khẩu lần đầu.
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  <Button variant="secondary" size="sm" onClick={() => setResult(null)}>
                    Đăng ký người tiếp theo
                  </Button>
                </div>
              </div>
            </section>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <SectionCard
                title="Hồ sơ & gói đăng ký"
                subtitle="Điền đầy đủ thông tin bắt buộc (*) để hoàn tất thủ tục tại quầy."
              >
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-4">
                    <p className="text-xs font-bold tracking-wider text-[var(--scms-accent-text)] uppercase">
                      1. Thông tin hội viên
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label htmlFor="fd-fullname" className="scms-label">
                          Họ và tên <span className="text-[var(--scms-danger)]">*</span>
                        </label>
                        <input
                          id="fd-fullname"
                          name="fullName"
                          required
                          minLength={2}
                          placeholder="Nguyễn Văn A"
                          className="scms-input"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="fd-phone" className="scms-label">
                          Số điện thoại <span className="text-[var(--scms-danger)]">*</span>
                        </label>
                        <input
                          id="fd-phone"
                          name="phoneNumber"
                          type="tel"
                          required
                          placeholder="0901234567"
                          className="scms-input"
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <label htmlFor="fd-email" className="scms-label">
                          Email <span className="text-[var(--scms-danger)]">*</span>
                        </label>
                        <input
                          id="fd-email"
                          name="email"
                          type="email"
                          required
                          maxLength={100}
                          placeholder="hoivien@example.com"
                          className="scms-input"
                        />
                        <p className="text-xs text-[var(--scms-text-muted)]">
                          Hội viên sẽ dùng email này tại màn hình Quên mật khẩu để đặt mật khẩu lần đầu.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="fd-dob" className="scms-label">
                          Ngày sinh
                        </label>
                        <input
                          id="fd-dob"
                          name="dateOfBirth"
                          type="date"
                          max={new Date().toISOString().slice(0, 10)}
                          className="scms-input"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="fd-gender" className="scms-label">
                          Giới tính
                        </label>
                        <select id="fd-gender" name="gender" defaultValue="" className="scms-select">
                          <option value="">Chưa cung cấp</option>
                          <option value="male">Nam</option>
                          <option value="female">Nữ</option>
                          <option value="other">Khác</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="fd-emergency" className="scms-label">
                          Liên hệ khẩn cấp
                        </label>
                        <input
                          id="fd-emergency"
                          name="emergencyContact"
                          placeholder="Tên & SĐT người thân"
                          className="scms-input"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="fd-address" className="scms-label">
                          Địa chỉ
                        </label>
                        <input
                          id="fd-address"
                          name="address"
                          placeholder="Số nhà, đường, quận/huyện..."
                          className="scms-input"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4 border-t border-[var(--scms-border)] pt-5">
                    <p className="text-xs font-bold tracking-wider text-[var(--scms-accent-text)] uppercase">
                      2. Gói tập & thanh toán
                    </p>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="space-y-1.5 sm:col-span-3">
                        <label htmlFor="fd-package" className="scms-label">
                          Gói tập <span className="text-[var(--scms-danger)]">*</span>
                        </label>
                        <select
                          id="fd-package"
                          name="packageId"
                          required
                          value={selectedPackageId}
                          onChange={(e) => setSelectedPackageId(e.target.value)}
                          disabled={loadingPackages || packages.length === 0}
                          className="scms-select"
                        >
                          <option value="" disabled>
                            {loadingPackages ? 'Đang tải danh sách gói tập...' : 'Chọn gói tập đang mở bán'}
                          </option>
                          {packages.map((pkg) => (
                            <option key={pkg.id} value={pkg.id}>
                              {pkg.name} ({pkg.id})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5 sm:col-span-1">
                        <label htmlFor="fd-billing" className="scms-label">
                          Chu kỳ thanh toán <span className="text-[var(--scms-danger)]">*</span>
                        </label>
                        <select
                          id="fd-billing"
                          name="billingPeriod"
                          value={billingPeriod}
                          onChange={(e) => {
                            const next = e.target.value as 'monthly' | 'yearly';
                            setBillingPeriod(next);
                            setQuantity((cur) => Math.min(cur, next === 'yearly' ? 3 : 6));
                          }}
                          className="scms-select"
                        >
                          <option value="monthly">Hàng tháng</option>
                          <option value="yearly">Hàng năm</option>
                        </select>
                      </div>

                      <div className="space-y-1.5 sm:col-span-1">
                        <label htmlFor="fd-quantity" className="scms-label">Số kỳ mua trước</label>
                        <select
                          id="fd-quantity"
                          name="quantity"
                          value={Math.min(quantity, billingPeriod === 'yearly' ? 3 : 6)}
                          onChange={(event) => setQuantity(Number(event.target.value) || 1)}
                          className="scms-select"
                        >
                          {Array.from({ length: billingPeriod === 'yearly' ? 3 : 6 }, (_, idx) => {
                            const n = idx + 1;
                            const pct =
                              billingPeriod === 'monthly' ? (n >= 6 ? 10 : n >= 3 ? 5 : 0) : 0;
                            return (
                              <option key={n} value={n}>
                                {n} {billingPeriod === 'yearly' ? 'năm' : 'tháng'}
                                {pct > 0 ? ` (−${pct}%)` : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <label htmlFor="fd-method" className="scms-label">
                          Phương thức thanh toán <span className="text-[var(--scms-danger)]">*</span>
                        </label>
                        <select
                          id="fd-method"
                          name="paymentMethod"
                          defaultValue="cash"
                          className="scms-select"
                        >
                          <option value="cash">Tiền mặt tại quầy</option>
                          <option value="bank_transfer">Chuyển khoản ngân hàng</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 border-t border-[var(--scms-border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-[var(--scms-text-muted)]">
                      Tài khoản và gói hội viên được kích hoạt đồng bộ ngay trong một thao tác duy nhất.
                    </p>
                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      loading={submitting}
                      disabled={loadingPackages || packages.length === 0}
                      leftIcon={<UserPlus className="h-4 w-4" />}
                    >
                      {submitting ? 'Đang tạo hội viên...' : 'Tạo hội viên & kích hoạt gói'}
                    </Button>
                  </div>
                </form>
              </SectionCard>
            </div>

            <div className="lg:col-span-4">
              <div className="space-y-5 lg:sticky lg:top-20">
                <SectionCard
                  title="Tóm tắt gói đã chọn"
                  subtitle="Kiểm tra nhanh quyền lợi và mức phí trước khi xác nhận."
                >
                  {loadingPackages ? (
                    <div className="space-y-3">
                      <SkeletonBlock className="h-5 w-40" />
                      <SkeletonBlock className="h-8 w-32" />
                      <SkeletonBlock className="h-4 w-full" />
                    </div>
                  ) : selectedPackage ? (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-[var(--scms-accent-text)]">
                            #{selectedPackage.id}
                          </p>
                          <h3 className="mt-0.5 text-lg font-extrabold text-[var(--scms-text)]">
                            {selectedPackage.name}
                          </h3>
                        </div>
                        <StatusBadge label="Đang mở bán" tone="lime" />
                      </div>

                      {selectedPackage.tagline ? (
                        <p className="text-xs leading-relaxed text-[var(--scms-text-secondary)]">
                          {selectedPackage.tagline}
                        </p>
                      ) : null}

                      <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
                        <p className="text-[11px] font-bold tracking-wider text-[var(--scms-text-muted)] uppercase">
                          Mức phí dự kiến ({billingPeriod === 'yearly' ? 'Hàng năm' : 'Hàng tháng'})
                        </p>
                        <p className="mt-1 font-display text-3xl font-extrabold text-[var(--scms-text)] tabular-nums">
                          {totalPrice !== null
                            ? `${totalPrice.toLocaleString('vi-VN')}₫`
                            : 'Chưa cấu hình giá'}
                        </p>
                        {previewPrice !== null && quantity > 1 ? <p className="mt-1 text-xs text-[var(--scms-text-muted)]">{quantity} kỳ × {previewPrice.toLocaleString('vi-VN')}₫{discountPct ? ` · giảm ${discountPct}%` : ''}</p> : null}
                      </div>

                      {selectedPackage.features.length > 0 ? (
                        <ul className="space-y-2 text-xs text-[var(--scms-text-secondary)]">
                          {selectedPackage.features.slice(0, 5).map((f) => (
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
                              <span className={f.isHighlighted ? 'font-semibold text-[var(--scms-text)]' : ''}>
                                {f.text}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--scms-text-muted)]">
                      Chưa có gói tập nào được chọn.
                    </p>
                  )}
                </SectionCard>

                <SectionCard title="Lưu ý vận hành tại quầy">
                  <ul className="space-y-3 text-xs leading-relaxed text-[var(--scms-text-secondary)]">
                    <li className="flex items-start gap-2.5">
                      <ShieldCheck
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--scms-accent-text)]"
                        aria-hidden="true"
                      />
                      <span>
                        Chỉ <strong className="text-[var(--scms-text)]">Lễ tân</strong> hoặc{' '}
                        <strong className="text-[var(--scms-text)]">Quản lý trung tâm</strong> được thực
                        hiện thao tác này.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CreditCard
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--scms-info-text)]"
                        aria-hidden="true"
                      />
                      <span>
                        Xác nhận phương thức thanh toán khớp với biên lai thu tại quầy trước khi bấm
                        tạo.
                      </span>
                    </li>
                  </ul>
                </SectionCard>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
