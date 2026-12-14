import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import {
  Ban,
  Banknote,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  FilePlus2,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Wallet,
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
import { membershipApi, type SubscriptionItem } from '@/features/memberships/api/membershipApi';
import { FRONT_DESK_ROLES, ROLE_LABELS, USER_ROLES } from '@/lib/roles';
import { paymentApi } from '../api/paymentApi';
import {
  createVnPayQrSessionForInvoice,
  createVnPayQrSessionForSubscription,
  VnPayQrModal,
  type VnPayQrSession,
} from '../components/VnPayQrModal';
import { PackageCheckoutWizard } from '../components/PackageCheckoutWizard';
import {
  formatVnd,
  getInvoiceStatusMeta,
  getInvoiceTypeMeta,
  type InvoiceItem,
  type PaymentMethod,
  type PendingSubscriptionItem,
} from '../types/payment';
import { VnPayReturnPage } from './VnPayReturnPage';

type PaymentsTab = 'invoices' | 'pending_subs';

function getInitials(name: string | null | undefined): string {
  const cleaned = (name ?? 'HV').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getInvoiceStatusTone(status: string): StatusTone {
  switch (status.toLowerCase()) {
    case 'completed':
      return 'lime';
    case 'pending':
      return 'amber';
    case 'failed':
      return 'rose';
    case 'cancelled':
    default:
      return 'slate';
  }
}

function formatCompactDateTime(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}`;
}

function getCompactPaymentMethodLabel(method: string | null | undefined): string {
  switch (method?.toLowerCase()) {
    case 'cash':
      return 'Tiền mặt';
    case 'bank_transfer':
      return 'VNPay / CK';
    default:
      return 'Chưa chọn';
  }
}

function PaymentsHubOverview() {
  const { role } = useAuth();
  const isFrontDesk = role !== null && FRONT_DESK_ROLES.includes(role);

  const [activeTab, setActiveTab] = useState<PaymentsTab>('invoices');
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'info'; message: string } | null>(
    null,
  );
  const [busyInvoiceId, setBusyInvoiceId] = useState<string | null>(null);

  // Front-desk pending subscriptions (unbilled / pending payment)
  const [pendingSubs, setPendingSubs] = useState<PendingSubscriptionItem[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [busySubId, setBusySubId] = useState<string | null>(null);

  // Collect invoice modal (Front desk)
  const [collectTarget, setCollectTarget] = useState<InvoiceItem | null>(null);
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>('cash');
  const [collectNote, setCollectNote] = useState('');
  const [collecting, setCollecting] = useState(false);

  // Cancel invoice modal (Front desk)
  const [cancelTarget, setCancelTarget] = useState<InvoiceItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Member pending subscriptions (so member can create invoice + scan VNPay QR in 1 click)
  const [memberPendingSubs, setMemberPendingSubs] = useState<SubscriptionItem[]>([]);

  // Local VNPay QR modal (Member & Front desk)
  const [vnpayModal, setVnpayModal] = useState<VnPayQrSession | null>(null);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isFrontDesk) {
        const paged = await paymentApi.listInvoices({
          status: statusFilter || undefined,
          page,
          pageSize: 20,
        });
        setInvoices(paged.items);
        setTotalCount(paged.totalCount);
        setTotalPages(Math.max(1, paged.totalPages));
      } else {
        const [list, mySubs] = await Promise.all([
          paymentApi.getMyInvoices(),
          membershipApi.getMySubscriptions().catch(() => [] as SubscriptionItem[]),
        ]);
        const filtered = statusFilter
          ? list.filter((x) => x.status.toLowerCase() === statusFilter)
          : list;
        setInvoices(filtered);
        setTotalCount(filtered.length);
        setTotalPages(1);
        setMemberPendingSubs(
          mySubs.filter((sub) => sub.paymentStatus.toLowerCase() === 'pending'),
        );
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [isFrontDesk, page, statusFilter]);

  const loadPendingSubs = useCallback(async () => {
    if (!isFrontDesk) return;
    setLoadingSubs(true);
    try {
      const data = await paymentApi.getPendingSubscriptions();
      setPendingSubs(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingSubs(false);
    }
  }, [isFrontDesk]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  useEffect(() => {
    if (isFrontDesk) {
      void loadPendingSubs();
    }
  }, [isFrontDesk, loadPendingSubs]);

  const handleRefreshAll = () => {
    setFeedback(null);
    void loadInvoices();
    if (isFrontDesk) {
      void loadPendingSubs();
    }
  };

  const handleCloseVnPayModal = () => {
    setVnpayModal(null);
  };

  const handlePayWithVnPay = async (invoice: InvoiceItem) => {
    setBusyInvoiceId(invoice.id);
    setError(null);
    try {
      const session = await createVnPayQrSessionForInvoice(invoice);
      setVnpayModal(session);
    } catch (err) {
      setError(err);
    } finally {
      setBusyInvoiceId(null);
    }
  };

  const handleMemberPayPendingSubWithVnPay = async (sub: SubscriptionItem) => {
    setBusySubId(sub.id);
    setError(null);
    try {
      const session = await createVnPayQrSessionForSubscription(sub.id);
      setVnpayModal(session);
      await loadInvoices();
    } catch (err) {
      setError(err);
    } finally {
      setBusySubId(null);
    }
  };

  const handlePrint = async (invoiceId: string) => {
    setBusyInvoiceId(invoiceId);
    setError(null);
    try {
      await paymentApi.openPrintableReceipt(invoiceId);
    } catch (err) {
      setError(err);
    } finally {
      setBusyInvoiceId(null);
    }
  };

  const handleOpenCollect = (invoice: InvoiceItem) => {
    setCollectTarget(invoice);
    setCollectMethod(invoice.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'cash');
    setCollectNote('');
    setError(null);
  };

  const handleConfirmCollect = async () => {
    if (!collectTarget) return;
    setCollecting(true);
    setError(null);
    try {
      const updated = await paymentApi.collectInvoice(collectTarget.id, collectMethod, collectNote);
      setCollectTarget(null);
      setFeedback({
        variant: 'success',
        message: `Đã thu tiền thành công hóa đơn ${updated.invoiceNumber} (${formatVnd(updated.totalAmount)}).`,
      });
      await Promise.all([loadInvoices(), loadPendingSubs()]);
    } catch (err) {
      setError(err);
    } finally {
      setCollecting(false);
    }
  };

  const handleOpenCancel = (invoice: InvoiceItem) => {
    setCancelTarget(invoice);
    setCancelReason('');
    setError(null);
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError(null);
    try {
      const updated = await paymentApi.cancelInvoice(cancelTarget.id, cancelReason);
      setCancelTarget(null);
      setFeedback({
        variant: 'info',
        message: `Đã hủy hóa đơn ${updated.invoiceNumber}.`,
      });
      await Promise.all([loadInvoices(), loadPendingSubs()]);
    } catch (err) {
      setError(err);
    } finally {
      setCancelling(false);
    }
  };

  const handleCreateInvoice = async (sub: PendingSubscriptionItem) => {
    setBusySubId(sub.subscriptionId);
    setError(null);
    try {
      const created = await paymentApi.createInvoice(sub.subscriptionId);
      setFeedback({
        variant: 'success',
        message: `Đã lập hóa đơn ${created.invoiceNumber} cho hội viên ${sub.memberName}.`,
      });
      setActiveTab('invoices');
      await Promise.all([loadInvoices(), loadPendingSubs()]);
    } catch (err) {
      setError(err);
    } finally {
      setBusySubId(null);
    }
  };

  const completedItems = invoices.filter((item) => item.status.toLowerCase() === 'completed');
  const pendingItems = invoices.filter((item) => item.status.toLowerCase() === 'pending');
  const completedTotal = completedItems.reduce((sum, item) => sum + item.totalAmount, 0);
  const pendingTotal = pendingItems.reduce((sum, item) => sum + item.totalAmount, 0);
  const successRate =
    invoices.length > 0 ? Math.round((completedItems.length * 100) / invoices.length) : 0;
  const featuredPendingInvoice = !isFrontDesk ? pendingItems[0] ?? null : null;
  const featuredPendingSub =
    !isFrontDesk && !featuredPendingInvoice ? memberPendingSubs[0] ?? null : null;

  const currentDateStr = new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="space-y-6">
      {/* Header: Editorial Athletic Banner for Member, TailAdmin PageHeader for Front Desk */}
      {!isFrontDesk ? (
        <section className="relative overflow-hidden rounded-[var(--scms-radius-card)] border border-[#0A0806] bg-[#0A0806] p-6 text-white sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[#D6FF68]"
          />
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 border border-[#D6FF68]/40 bg-[#D6FF68]/10 px-2.5 py-1 text-[11px] font-bold tracking-widest text-[#D6FF68] uppercase">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Cổng Thanh Toán Hội Viên · VNPay
              </div>
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-white uppercase sm:text-4xl">
                Hóa đơn &amp; Thanh toán gói tập
              </h1>
              <p className="max-w-2xl text-sm text-[#D5D0C5]">
                Tra cứu toàn bộ hóa đơn đăng ký gói tập, thanh toán trực tuyến bảo mật qua cổng
                VNPay và tải biên nhận điện tử bất kỳ lúc nào.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Lọc trạng thái hóa đơn"
                className="h-10 rounded-[var(--scms-radius-input)] border border-[#443F3A] bg-[#1A1714] px-3 py-0 text-sm leading-none font-medium text-white focus:border-[#D6FF68] focus:outline-none"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="pending">Chờ thanh toán</option>
                <option value="completed">Đã thanh toán</option>
                <option value="cancelled">Đã hủy</option>
                <option value="failed">Thất bại</option>
              </select>
              <button
                type="button"
                onClick={handleRefreshAll}
                disabled={loading}
                className="inline-flex h-10 items-center gap-2 rounded-[var(--scms-radius-btn)] border border-[#443F3A] bg-[#1A1714] px-4 text-sm font-semibold text-white transition-colors hover:border-[#D6FF68] hover:text-[#D6FF68] disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            </div>
          </div>

          {/* Stark VNPay Checkout Callout if Member has a pending invoice */}
          {featuredPendingInvoice ? (
            <div className="mt-6 flex flex-col justify-between gap-4 border-t border-[#443F3A] pt-5 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="text-[11px] font-bold tracking-widest text-[#D6FF68] uppercase">
                  Hóa đơn đang chờ thanh toán ({pendingItems.length})
                </p>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-mono text-sm font-bold text-white">
                    {featuredPendingInvoice.invoiceNumber}
                  </span>
                  <span className="text-sm text-[#D5D0C5]">
                    {featuredPendingInvoice.packageName ?? 'Gói hội viên SmartGym'}
                  </span>
                  <span className="font-display text-2xl font-extrabold text-[#D6FF68] tabular-nums">
                    {formatVnd(featuredPendingInvoice.totalAmount)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={busyInvoiceId === featuredPendingInvoice.id}
                onClick={() => void handlePayWithVnPay(featuredPendingInvoice)}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[var(--scms-radius-btn)] bg-[#D6FF68] px-5 text-sm font-extrabold tracking-wide text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] disabled:opacity-60"
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                {busyInvoiceId === featuredPendingInvoice.id
                  ? 'Đang tạo mã VNPay...'
                  : 'Thanh toán VNPay (QR)'}
              </button>
            </div>
          ) : featuredPendingSub ? (
            <div className="mt-6 flex flex-col justify-between gap-4 border-t border-[#443F3A] pt-5 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="text-[11px] font-bold tracking-widest text-[#D6FF68] uppercase">
                  Gói đăng ký đang chờ thanh toán ({memberPendingSubs.length})
                </p>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-sm font-bold text-white">
                    {featuredPendingSub.packageName ?? featuredPendingSub.packageId ?? 'Gói hội viên SmartGym'}
                  </span>
                  <span className="text-xs text-[#D5D0C5]">
                    {featuredPendingSub.startDate.slice(0, 10)} → {featuredPendingSub.endDate.slice(0, 10)}
                  </span>
                  <span className="font-display text-2xl font-extrabold text-[#D6FF68] tabular-nums">
                    {formatVnd(featuredPendingSub.totalAmount)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={busySubId === featuredPendingSub.id}
                onClick={() => void handleMemberPayPendingSubWithVnPay(featuredPendingSub)}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[var(--scms-radius-btn)] bg-[#D6FF68] px-5 text-sm font-extrabold tracking-wide text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] disabled:opacity-60"
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                {busySubId === featuredPendingSub.id
                  ? 'Đang tạo hóa đơn & mã QR...'
                  : 'Tạo hóa đơn & Quét mã VNPay QR'}
              </button>
            </div>
          ) : null}
        </section>
      ) : (
        <PageHeader
          eyebrow={`Thanh toán & Hóa đơn · ${currentDateStr}`}
          title="Quản lý Thanh toán & Hóa đơn"
          description={`Theo dõi giao dịch, thu tiền tại quầy (Tiền mặt / Chuyển khoản), thanh toán VNPay và biên nhận điện tử dành cho ${role ? ROLE_LABELS[role] : 'Nhân viên'}.`}
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              {activeTab === 'invoices' ? (
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Lọc trạng thái hóa đơn"
                  className="scms-select w-auto min-w-[175px]"
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="pending">Chờ thanh toán</option>
                  <option value="completed">Đã thanh toán</option>
                  <option value="cancelled">Đã hủy</option>
                  <option value="failed">Thất bại</option>
                </select>
              ) : null}
              <Button
                variant="secondary"
                onClick={handleRefreshAll}
                disabled={loading || loadingSubs}
                leftIcon={
                  <RefreshCw className={`h-4 w-4 ${loading || loadingSubs ? 'animate-spin' : ''}`} />
                }
              >
                Làm mới
              </Button>
            </div>
          }
        />
      )}

      {/* 3-Step Package-First Checkout Wizard for Members */}
      {role === USER_ROLES.MEMBER ? (
        <PackageCheckoutWizard
          onOpenVnPayModal={(session) => setVnpayModal(session)}
          onCompleted={async (message) => {
            setFeedback({ variant: 'success', message });
            await loadInvoices();
          }}
        />
      ) : null}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label={isFrontDesk ? 'Tổng thực thu (trang hiện tại)' : 'Tổng đã thanh toán'}
          value={formatVnd(completedTotal)}
          icon={Wallet}
          accent="lime"
          delta={`${successRate}%`}
          deltaTone="positive"
          hint={`${completedItems.length} hóa đơn hoàn tất`}
        />
        <StatCard
          label="Tổng số hóa đơn"
          value={`${totalCount} hóa đơn`}
          icon={Receipt}
          accent="sky"
          hint={
            isFrontDesk
              ? `Trang ${page} / ${totalPages} · Tối đa 20 dòng/trang`
              : 'Tất cả hóa đơn của bạn'
          }
        />
        <StatCard
          label="Chờ thanh toán"
          value={formatVnd(pendingTotal)}
          icon={Clock}
          accent="amber"
          hint={`${pendingItems.length} hóa đơn chưa thu tiền`}
        />
      </div>

      {/* Front-desk segmented tabs */}
      {isFrontDesk ? (
        <div className="inline-flex flex-wrap gap-1 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={`inline-flex items-center gap-2 rounded-[var(--scms-radius-btn)] px-3.5 py-2 text-xs transition-colors ${
              activeTab === 'invoices'
                ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface)] hover:text-[var(--scms-text)]'
            }`}
          >
            <Receipt className="h-3.5 w-3.5" />
            Danh sách hóa đơn ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pending_subs')}
            className={`inline-flex items-center gap-2 rounded-[var(--scms-radius-btn)] px-3.5 py-2 text-xs transition-colors ${
              activeTab === 'pending_subs'
                ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface)] hover:text-[var(--scms-text)]'
            }`}
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Gói chờ lập hóa đơn
            {pendingSubs.length > 0 ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  activeTab === 'pending_subs'
                    ? 'bg-[var(--scms-accent-ink)]/15 text-[var(--scms-accent-ink)]'
                    : 'border border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] text-[var(--scms-warn-text)]'
                }`}
              >
                {pendingSubs.length}
              </span>
            ) : null}
          </button>
        </div>
      ) : null}

      {feedback ? <AlertBanner variant={feedback.variant} message={feedback.message} /> : null}
      {error ? (
        <ApiProblemAlert error={error} fallback="Không thể tải hoặc xử lý dữ liệu thanh toán." />
      ) : null}

      {/* Main Content */}
      {activeTab === 'invoices' ? (
        <SectionCard
          title="Danh sách hóa đơn & giao dịch"
          subtitle="Thanh toán trực tuyến qua cổng VNPay, thu tiền tại quầy hoặc xuất biên nhận điện tử."
          noPadding
        >
          {loading ? (
            <div className="space-y-3 p-5">
              <SkeletonCard lines={2} />
              <SkeletonCard lines={2} />
            </div>
          ) : invoices.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="Không tìm thấy hóa đơn phù hợp"
              description="Khi có đăng ký gói tập hoặc lập hóa đơn mới, dữ liệu giao dịch sẽ hiển thị tại đây."
              className="border-0 bg-transparent"
            />
          ) : (
            <>
              <div className="scms-table-wrap rounded-none border-x-0 border-t-0">
                <table className="scms-table">
                  <thead>
                    <tr>
                      <th className="scms-th px-2.5 py-2.5">Mã hóa đơn</th>
                      {isFrontDesk ? <th className="scms-th px-2.5 py-2.5">Hội viên</th> : null}
                      <th className="scms-th px-2.5 py-2.5">Gói tập</th>
                      <th className="scms-th px-2.5 py-2.5 text-right">Số tiền</th>
                      <th className="scms-th px-2.5 py-2.5">Phương thức</th>
                      <th className="scms-th px-2.5 py-2.5">Trạng thái</th>
                      <th className="scms-th px-2.5 py-2.5">Ngày thanh toán</th>
                      <th className="scms-th px-2.5 py-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((item) => {
                      const statusMeta = getInvoiceStatusMeta(item.status);
                      const isPending = item.status.toLowerCase() === 'pending';
                      const isBusy = busyInvoiceId === item.id;

                      return (
                        <tr key={item.id} className="scms-tr">
                          <td className="scms-td px-2.5 py-2.5 whitespace-nowrap">
                            <p className="font-mono text-[11px] font-bold whitespace-nowrap text-[var(--scms-accent-text)]">
                              {item.invoiceNumber}
                            </p>
                            <p className="mt-0.5 text-[11px] whitespace-nowrap text-[var(--scms-text-muted)] tabular-nums">
                              {formatCompactDateTime(item.createdAt)}
                            </p>
                          </td>
                          {isFrontDesk ? (
                            <td className="scms-td px-2.5 py-2.5">
                              <div className="flex items-center gap-2">
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[11px] font-bold text-[var(--scms-accent-text)]">
                                  {getInitials(item.memberName)}
                                </div>
                                <div className="min-w-0 max-w-[140px]">
                                  <p
                                    className="truncate text-xs font-semibold text-[var(--scms-text)]"
                                    title={item.memberName ?? 'Hội viên'}
                                  >
                                    {item.memberName ?? 'Hội viên'}
                                  </p>
                                  <p className="truncate font-mono text-[11px] text-[var(--scms-text-muted)]">
                                    {item.memberCode ?? '—'}
                                  </p>
                                </div>
                              </div>
                            </td>
                          ) : null}
                          <td className="scms-td px-2.5 py-2.5">
                            <p
                              className="max-w-[145px] truncate text-xs font-medium text-[var(--scms-text)]"
                              title={item.packageName ?? 'Gói hội viên'}
                            >
                              {item.packageName ?? 'Gói hội viên'}
                            </p>
                            {(() => {
                              const typeMeta = getInvoiceTypeMeta(item.invoiceType);
                              return (
                                <div className="mt-1">
                                  <StatusBadge
                                    label={typeMeta.label}
                                    tone={typeMeta.tone}
                                    dot={false}
                                    className="px-1.5 py-0 text-[10px] whitespace-nowrap"
                                  />
                                </div>
                              );
                            })()}
                          </td>
                          <td className="scms-td px-2.5 py-2.5 text-right text-xs font-extrabold whitespace-nowrap text-[var(--scms-text)] tabular-nums">
                            {formatVnd(item.totalAmount)}
                          </td>
                          <td className="scms-td px-2.5 py-2.5 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-[var(--scms-text-secondary)]">
                              {item.paymentMethod?.toLowerCase() === 'cash' ? (
                                <Banknote className="h-3 w-3 shrink-0 text-[var(--scms-accent-text)]" />
                              ) : (
                                <Building2 className="h-3 w-3 shrink-0 text-[var(--scms-info-text)]" />
                              )}
                              {getCompactPaymentMethodLabel(item.paymentMethod)}
                            </span>
                          </td>
                          <td className="scms-td px-2.5 py-2.5 whitespace-nowrap">
                            <StatusBadge
                              label={statusMeta.label}
                              tone={getInvoiceStatusTone(item.status)}
                            />
                          </td>
                          <td className="scms-td px-2.5 py-2.5 text-[11px] whitespace-nowrap text-[var(--scms-text-muted)] tabular-nums">
                            {formatCompactDateTime(item.paidAt)}
                          </td>
                          <td className="scms-td px-2.5 py-2.5 text-right">
                            <div
                              className={`ml-auto flex flex-wrap items-center justify-end gap-1 ${
                                isPending && isFrontDesk ? 'max-w-[205px]' : ''
                              }`}
                            >
                              {isPending && isFrontDesk ? (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  className="px-2.5 whitespace-nowrap"
                                  onClick={() => handleOpenCollect(item)}
                                  disabled={isBusy}
                                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                >
                                  Thu tiền
                                </Button>
                              ) : null}
                              {isPending ? (
                                <Button
                                  size="sm"
                                  variant={isFrontDesk ? 'secondary' : 'primary'}
                                  className="px-2.5 whitespace-nowrap"
                                  onClick={() => void handlePayWithVnPay(item)}
                                  loading={isBusy}
                                  leftIcon={<QrCode className="h-3.5 w-3.5" />}
                                >
                                  VNPay QR
                                </Button>
                              ) : null}
                              {isPending && isFrontDesk ? (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  className="px-2.5 whitespace-nowrap"
                                  onClick={() => handleOpenCancel(item)}
                                  disabled={isBusy}
                                  title="Hủy hóa đơn"
                                  aria-label={`Hủy hóa đơn ${item.invoiceNumber}`}
                                  leftIcon={<Ban className="h-3.5 w-3.5" />}
                                >
                                  Hủy
                                </Button>
                              ) : null}
                              <Button
                                size="sm"
                                variant="ghost"
                                className="px-2.5 whitespace-nowrap"
                                onClick={() => void handlePrint(item.id)}
                                disabled={isBusy}
                                title="Xem & In biên nhận"
                                leftIcon={<Printer className="h-3.5 w-3.5" />}
                              >
                                Biên nhận
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {isFrontDesk && totalPages > 1 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--scms-border)] px-6 py-3.5 text-xs text-[var(--scms-text-muted)]">
                  <span className="tabular-nums">
                    Trang <strong className="text-[var(--scms-text)]">{page}</strong> / {totalPages}{' '}
                    · Tổng <strong className="text-[var(--scms-text)]">{totalCount}</strong> hóa đơn
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={page <= 1 || loading}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                    >
                      Trước
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={page >= totalPages || loading}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                    >
                      Sau
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </SectionCard>
      ) : (
        <SectionCard
          title="Gói đăng ký chờ lập hóa đơn"
          subtitle="Danh sách gói hội viên đang ở trạng thái chờ thanh toán. Lập hóa đơn để tiến hành thu tiền hoặc gửi liên kết VNPay."
          noPadding
        >
          {loadingSubs ? (
            <div className="space-y-3 p-5">
              <SkeletonCard lines={2} />
            </div>
          ) : pendingSubs.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="Không có gói đăng ký nào chờ lập hóa đơn"
              description="Tất cả các gói tập chờ thanh toán đã được lập hóa đơn hoặc hoàn tất."
              className="border-0 bg-transparent"
            />
          ) : (
            <div className="scms-table-wrap rounded-none border-x-0 border-t-0">
              <table className="scms-table min-w-[760px]">
                <thead>
                  <tr>
                    <th className="scms-th">Hội viên</th>
                    <th className="scms-th">Gói tập</th>
                    <th className="scms-th">Hiệu lực</th>
                    <th className="scms-th text-right">Số tiền</th>
                    <th className="scms-th">Trạng thái HĐ</th>
                    <th className="scms-th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingSubs.map((sub) => {
                    const hasInvoice = Boolean(sub.existingInvoiceId);
                    const isBusy = busySubId === sub.subscriptionId;

                    return (
                      <tr key={sub.subscriptionId} className="scms-tr">
                        <td className="scms-td">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-xs font-bold text-[var(--scms-accent-text)]">
                              {getInitials(sub.memberName)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[var(--scms-text)]">
                                {sub.memberName}
                              </p>
                              <p className="truncate font-mono text-xs text-[var(--scms-text-muted)]">
                                {sub.memberCode ?? '—'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="scms-td">
                          <p className="font-medium text-[var(--scms-text)]">
                            {sub.packageName ?? 'Gói tập'}
                          </p>
                          <p className="text-xs text-[var(--scms-text-muted)]">
                            {sub.billingPeriod ?? 'Tiêu chuẩn'}
                          </p>
                        </td>
                        <td className="scms-td text-xs text-[var(--scms-text-secondary)] tabular-nums">
                          {sub.startDate} → {sub.endDate}
                        </td>
                        <td className="scms-td text-right font-extrabold text-[var(--scms-text)] tabular-nums">
                          {formatVnd(sub.totalAmount)}
                        </td>
                        <td className="scms-td">
                          {hasInvoice ? (
                            <StatusBadge
                              label={
                                getInvoiceStatusMeta(sub.existingInvoiceStatus ?? 'pending').label
                              }
                              tone={getInvoiceStatusTone(sub.existingInvoiceStatus ?? 'pending')}
                            />
                          ) : (
                            <StatusBadge label="Chưa lập HĐ" tone="amber" />
                          )}
                        </td>
                        <td className="scms-td text-right">
                          {hasInvoice ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setActiveTab('invoices')}
                            >
                              Xem hóa đơn
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="primary"
                              loading={isBusy}
                              onClick={() => void handleCreateInvoice(sub)}
                              leftIcon={<FilePlus2 className="h-3.5 w-3.5" />}
                            >
                              Lập hóa đơn
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {/* Modal: Collect Invoice (Front Desk) */}
      <ModalDialog
        open={collectTarget !== null}
        onClose={() => {
          if (!collecting) setCollectTarget(null);
        }}
        title="Xác nhận thu tiền hóa đơn"
        subtitle={
          collectTarget
            ? `Hóa đơn ${collectTarget.invoiceNumber} · ${collectTarget.memberName ?? 'Hội viên'}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setCollectTarget(null)}
              disabled={collecting}
            >
              Hủy bỏ
            </Button>
            <Button
              variant="primary"
              loading={collecting}
              onClick={() => void handleConfirmCollect()}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              Xác nhận đã thu tiền
            </Button>
          </>
        }
      >
        {collectTarget ? (
          <div className="space-y-5">
            {/* Amount Summary Card */}
            <div className="flex items-center justify-between gap-4 rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] p-4">
              <div>
                <p className="text-xs font-semibold text-[var(--scms-accent-text)]">
                  Số tiền cần thu
                </p>
                <p className="mt-0.5 text-sm font-bold text-[var(--scms-text)]">
                  {collectTarget.packageName ?? 'Gói hội viên'}
                </p>
              </div>
              <p className="font-display text-2xl font-extrabold text-[var(--scms-text)] tabular-nums">
                {formatVnd(collectTarget.totalAmount)}
              </p>
            </div>

            {/* Payment Method Cards */}
            <div className="space-y-2">
              <span className="scms-label">Phương thức thanh toán</span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      value: 'cash' as const,
                      title: 'Tiền mặt tại quầy',
                      desc: 'Thu trực tiếp & xuất biên nhận ngay',
                      icon: Banknote,
                    },
                    {
                      value: 'bank_transfer' as const,
                      title: 'Chuyển khoản ngân hàng',
                      desc: 'Đã nhận tiền qua tài khoản trung tâm',
                      icon: Building2,
                    },
                  ] as const
                ).map((method) => {
                  const Icon = method.icon;
                  const active = collectMethod === method.value;
                  return (
                    <button
                      key={method.value}
                      type="button"
                      onClick={() => setCollectMethod(method.value)}
                      className={`flex items-start gap-3 rounded-[var(--scms-radius-card)] border p-3.5 text-left transition-all ${
                        active
                          ? 'border-[var(--scms-accent-hover)] bg-[var(--scms-accent-bg)] ring-1 ring-[var(--scms-accent-border)]'
                          : 'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] hover:border-[var(--scms-border-strong)] hover:bg-[var(--scms-surface-hover)]'
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] ${
                          active
                            ? 'bg-[var(--scms-accent)] text-[var(--scms-accent-ink)]'
                            : 'border border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text-muted)]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--scms-text)]">{method.title}</p>
                        <p className="mt-0.5 text-xs text-[var(--scms-text-muted)]">
                          {method.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Note */}
            <div className="space-y-1.5">
              <label htmlFor="collect-note" className="scms-label">
                Ghi chú giao dịch (tùy chọn)
              </label>
              <textarea
                id="collect-note"
                rows={2}
                value={collectNote}
                onChange={(e) => setCollectNote(e.target.value)}
                placeholder="VD: Đã đối chiếu biên lai chuyển khoản Vietcombank..."
                className="scms-textarea"
              />
            </div>
          </div>
        ) : null}
      </ModalDialog>

      {/* Modal: Cancel Invoice (Front Desk) */}
      <ModalDialog
        open={cancelTarget !== null}
        onClose={() => {
          if (!cancelling) setCancelTarget(null);
        }}
        title="Hủy hóa đơn chờ thanh toán"
        subtitle={
          cancelTarget
            ? `Hóa đơn ${cancelTarget.invoiceNumber} · ${formatVnd(cancelTarget.totalAmount)}`
            : undefined
        }
        maxWidth="md"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setCancelTarget(null)}
              disabled={cancelling}
            >
              Quay lại
            </Button>
            <Button
              variant="danger"
              loading={cancelling}
              onClick={() => void handleConfirmCancel()}
              leftIcon={<Ban className="h-4 w-4" />}
            >
              Xác nhận hủy hóa đơn
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--scms-text-secondary)]">
            Hóa đơn sau khi hủy sẽ không thể thu tiền hoặc thanh toán qua VNPay. Hành động này sẽ
            được ghi nhận vào nhật ký kiểm toán.
          </p>
          <div className="space-y-1.5">
            <label htmlFor="cancel-reason" className="scms-label">
              Lý do hủy (tùy chọn)
            </label>
            <input
              id="cancel-reason"
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="VD: Hội viên đổi gói tập khác..."
              className="scms-input"
            />
          </div>
        </div>
      </ModalDialog>

      {/* Modal: Local VNPay 2.1.0 QR Payment */}
      <VnPayQrModal
        session={vnpayModal}
        onClose={handleCloseVnPayModal}
        showMemberMeta={isFrontDesk}
      />
    </div>
  );
}

export function PaymentsModulePage() {
  return (
    <Routes>
      <Route index element={<PaymentsHubOverview />} />
      <Route path="vnpay-return" element={<VnPayReturnPage />} />
      <Route path="*" element={<Navigate to="/payments" replace />} />
    </Routes>
  );
}
