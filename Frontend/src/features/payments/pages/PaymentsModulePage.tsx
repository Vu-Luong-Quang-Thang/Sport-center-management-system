import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Eye,
  FilePlus2,
  Loader2,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiError } from '@/lib/apiClient';
import { paymentApi } from '../api/paymentApi';
import type { InvoiceItem, PendingSubscriptionItem } from '../types/payment';

const PAGE_SIZE = 12;

const INVOICE_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  completed: {
    label: 'Đã thanh toán',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  pending: {
    label: 'Chờ thanh toán',
    badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  },
  cancelled: {
    label: 'Đã hủy',
    badgeClass: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  },
  failed: {
    label: 'Thất bại',
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  },
  refunded: {
    label: 'Hoàn tiền',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  },
};

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Math.round(amount))}₫`;
}

function formatDateTimeVn(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

function formatDateOnlyVn(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

function formatPaymentMethod(method: string | null | undefined): string {
  switch ((method ?? '').trim().toLowerCase()) {
    case 'cash':
      return 'Tiền mặt';
    case 'bank_transfer':
      return 'Chuyển khoản / VNPay';
    default:
      return 'Chưa chọn';
  }
}

function getInitials(name: string | null | undefined): string {
  const parts = (name ?? 'HV').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function PaymentsModulePage() {
  const [activeTab, setActiveTab] = useState<'invoices' | 'pending'>('invoices');

  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [pendingSubs, setPendingSubs] = useState<PendingSubscriptionItem[]>([]);

  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [loadingPending, setLoadingPending] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'error' | 'info'; message: string } | null>(null);

  const [detailInvoice, setDetailInvoice] = useState<InvoiceItem | null>(null);
  const [collectTarget, setCollectTarget] = useState<InvoiceItem | null>(null);
  const [collectMethod, setCollectMethod] = useState<'cash' | 'bank_transfer'>('cash');
  const [collectNote, setCollectNote] = useState('');
  const [collectError, setCollectError] = useState<string | null>(null);
  const [collecting, setCollecting] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<InvoiceItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const [creatingSubId, setCreatingSubId] = useState<string | null>(null);
  const [printingId, setPrintingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoadingInvoices(true);
    setLoadingPending(true);
    setError(null);

    try {
      const [invoicePage, pendingList] = await Promise.all([
        paymentApi.getInvoices({
          status: statusFilter || undefined,
          from: fromDate ? `${fromDate}T00:00:00+07:00` : undefined,
          to: toDate ? `${toDate}T23:59:59+07:00` : undefined,
          page,
          pageSize: PAGE_SIZE,
        }),
        paymentApi.getPendingSubscriptions(),
      ]);

      setInvoices(invoicePage.items);
      setTotalCount(invoicePage.totalCount);
      setTotalPages(Math.max(1, invoicePage.totalPages || 1));
      setPendingSubs(pendingList);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Không thể tải dữ liệu hóa đơn và gói chờ thu.');
    } finally {
      setLoadingInvoices(false);
      setLoadingPending(false);
    }
  }, [fromDate, page, statusFilter, toDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (collectTarget && !collecting) setCollectTarget(null);
      else if (cancelTarget && !cancelling) setCancelTarget(null);
      else if (detailInvoice) setDetailInvoice(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cancelTarget, cancelling, collectTarget, collecting, detailInvoice]);

  const filteredInvoices = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return invoices;
    return invoices.filter((item) =>
      [item.invoiceNumber, item.memberName, item.memberCode, item.packageName, item.gatewayTransactionReference]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(keyword)),
    );
  }, [invoices, search]);

  const filteredPendingSubs = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return pendingSubs;
    return pendingSubs.filter((item) =>
      [item.memberName, item.memberCode, item.packageName]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(keyword)),
    );
  }, [pendingSubs, search]);

  const pageKpis = useMemo(() => {
    const completed = invoices.filter((i) => i.status.toLowerCase() === 'completed');
    const pending = invoices.filter((i) => i.status.toLowerCase() === 'pending');
    return {
      completedAmount: completed.reduce((sum, i) => sum + i.totalAmount, 0),
      completedCount: completed.length,
      pendingAmount: pending.reduce((sum, i) => sum + i.totalAmount, 0),
      pendingCount: pending.length,
      pendingSubsAmount: pendingSubs.reduce((sum, s) => sum + s.totalAmount, 0),
    };
  }, [invoices, pendingSubs]);

  const openCollectModal = (invoice: InvoiceItem) => {
    setCollectTarget(invoice);
    setCollectMethod(
      invoice.paymentMethod?.toLowerCase() === 'bank_transfer' ? 'bank_transfer' : 'cash',
    );
    setCollectNote('');
    setCollectError(null);
  };

  const openCancelModal = (invoice: InvoiceItem) => {
    setCancelTarget(invoice);
    setCancelReason('');
    setCancelError(null);
  };

  const handleCollectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    setCollecting(true);
    setCollectError(null);
    try {
      const updated = await paymentApi.collectInvoice(collectTarget.id, {
        paymentMethod: collectMethod,
        note: collectNote.trim() || null,
      });
      setCollectTarget(null);
      if (detailInvoice?.id === updated.id) {
        setDetailInvoice(updated);
      }
      setFeedback({
        variant: 'success',
        message: `Đã xác nhận thu ${formatVnd(updated.totalAmount)} cho hóa đơn ${updated.invoiceNumber}.`,
      });
      await loadData();
    } catch (err: unknown) {
      setCollectError(err instanceof ApiError ? err.message : 'Không thể xác nhận thu tiền.');
    } finally {
      setCollecting(false);
    }
  };

  const handleCancelSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    setCancelError(null);
    try {
      const updated = await paymentApi.cancelInvoice(cancelTarget.id, {
        reason: cancelReason.trim() || null,
      });
      setCancelTarget(null);
      if (detailInvoice?.id === updated.id) {
        setDetailInvoice(updated);
      }
      setFeedback({
        variant: 'info',
        message: `Đã hủy hóa đơn ${updated.invoiceNumber}.`,
      });
      await loadData();
    } catch (err: unknown) {
      setCancelError(err instanceof ApiError ? err.message : 'Không thể hủy hóa đơn.');
    } finally {
      setCancelling(false);
    }
  };

  const handleCreateInvoiceForSub = async (sub: PendingSubscriptionItem) => {
    setCreatingSubId(sub.subscriptionId);
    setFeedback(null);
    try {
      const created = await paymentApi.createInvoice(sub.subscriptionId);
      setFeedback({
        variant: 'success',
        message: `Đã lập hóa đơn ${created.invoiceNumber} cho hội viên ${sub.memberName}.`,
      });
      await loadData();
      openCollectModal(created);
    } catch (err: unknown) {
      setFeedback({
        variant: 'error',
        message: err instanceof ApiError ? err.message : 'Không thể lập hóa đơn cho gói đăng ký này.',
      });
    } finally {
      setCreatingSubId(null);
    }
  };

  const handleCollectExistingFromSub = async (sub: PendingSubscriptionItem) => {
    if (!sub.existingInvoiceId) return;
    setCreatingSubId(sub.subscriptionId);
    try {
      const inv = await paymentApi.getInvoice(sub.existingInvoiceId);
      openCollectModal(inv);
    } catch (err: unknown) {
      setFeedback({
        variant: 'error',
        message: err instanceof ApiError ? err.message : 'Không tải được hóa đơn đã tạo.',
      });
    } finally {
      setCreatingSubId(null);
    }
  };

  const handlePrintReceipt = async (invoiceId: string) => {
    setPrintingId(invoiceId);
    try {
      await paymentApi.openPrintReceipt(invoiceId);
    } catch (err: unknown) {
      setFeedback({
        variant: 'error',
        message: err instanceof ApiError ? err.message : 'Không thể mở biên nhận in.',
      });
    } finally {
      setPrintingId(null);
    }
  };

  const handleExportCsv = () => {
    if (filteredInvoices.length === 0) {
      setFeedback({ variant: 'info', message: 'Không có hóa đơn phù hợp để xuất CSV.' });
      return;
    }

    const headers = [
      'Mã hóa đơn',
      'Hội viên',
      'Mã hội viên',
      'Gói tập',
      'Số tiền (VND)',
      'Phương thức',
      'Trạng thái',
      'Ngày lập (UTC+7)',
      'Ngày thanh toán (UTC+7)',
    ];
    const rows = filteredInvoices.map((i) => [
      i.invoiceNumber,
      i.memberName ?? 'Hội viên',
      i.memberCode ?? '',
      i.packageName ?? '',
      i.totalAmount,
      formatPaymentMethod(i.paymentMethod),
      INVOICE_STATUS_META[i.status.toLowerCase()]?.label ?? i.status,
      formatDateTimeVn(i.createdAt),
      formatDateTimeVn(i.paidAt),
    ]);

    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smartgym-invoices-page-${page}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-[11px] font-extrabold tracking-[1.5px] text-emerald-600 uppercase">
            Flow 3 · Thu ngân & Hóa đơn
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Quản lý Thanh toán & Hóa đơn
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Tra cứu hóa đơn, lập phiếu thu cho gói chờ kích hoạt, xác nhận thanh toán tại quầy và in biên nhận.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Xuất CSV trang hiện tại
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loadingInvoices}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loadingInvoices ? 'animate-spin' : ''}`} />
            Làm mới dữ liệu
          </button>
        </div>
      </div>

      {feedback ? <AlertBanner variant={feedback.variant} message={feedback.message} /> : null}
      {error ? <AlertBanner variant="error" title="Lỗi tải dữ liệu thanh toán" message={error} /> : null}

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Thực thu (Trang này)</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-black tracking-tight text-slate-900 tabular-nums">
            {loadingInvoices ? '--' : formatVnd(pageKpis.completedAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {pageKpis.completedCount} hóa đơn hoàn tất trên trang {page}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Tổng hóa đơn khớp lọc</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-black tracking-tight text-slate-900 tabular-nums">
            {loadingInvoices ? '--' : totalCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Trang {page} / {totalPages}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Hóa đơn chờ thu</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-black tracking-tight text-slate-900 tabular-nums">
            {loadingInvoices ? '--' : formatVnd(pageKpis.pendingAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{pageKpis.pendingCount} hóa đơn đang chờ trên trang</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Gói chờ lập hóa đơn</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <CreditCard className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-black tracking-tight text-slate-900 tabular-nums">
            {loadingPending ? '--' : pendingSubs.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Giá trị dự kiến: {formatVnd(pageKpis.pendingSubsAmount)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-6 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('invoices')}
          className={`pb-3 text-sm transition-colors ${
            activeTab === 'invoices'
              ? 'border-b-2 border-emerald-600 font-bold text-emerald-700'
              : 'font-medium text-slate-500 hover:text-slate-800'
          }`}
        >
          Danh sách hóa đơn ({totalCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className={`inline-flex items-center gap-2 pb-3 text-sm transition-colors ${
            activeTab === 'pending'
              ? 'border-b-2 border-emerald-600 font-bold text-emerald-700'
              : 'font-medium text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Gói chờ thu tiền</span>
          {pendingSubs.length > 0 ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
              {pendingSubs.length}
            </span>
          ) : null}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã hóa đơn, tên hội viên, mã HV, gói tập..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          {activeTab === 'invoices' ? (
            <>
              <select
                aria-label="Lọc trạng thái hóa đơn"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="pending">Chờ thanh toán</option>
                <option value="completed">Đã thanh toán</option>
                <option value="cancelled">Đã hủy</option>
                <option value="failed">Thất bại</option>
                <option value="refunded">Hoàn tiền</option>
              </select>

              <input
                type="date"
                aria-label="Từ ngày"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
              />

              <div className="flex gap-2">
                <input
                  type="date"
                  aria-label="Đến ngày"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setPage(1);
                  }}
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleResetFilters}
                  title="Đặt lại bộ lọc"
                  className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Invoices Tab */}
      {activeTab === 'invoices' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {loadingInvoices ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
              Đang tải danh sách hóa đơn...
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Receipt className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-bold text-slate-800">Không tìm thấy hóa đơn phù hợp</p>
              <p className="mt-1 text-xs text-slate-500">
                Thử thay đổi bộ lọc ngày/trạng thái hoặc kiểm tra tab Gói chờ thu tiền.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3.5">Mã hóa đơn</th>
                    <th className="px-4 py-3.5">Hội viên</th>
                    <th className="px-4 py-3.5">Gói tập</th>
                    <th className="px-4 py-3.5">Số tiền</th>
                    <th className="px-4 py-3.5">Phương thức</th>
                    <th className="px-4 py-3.5">Trạng thái</th>
                    <th className="px-4 py-3.5">Ngày lập (UTC+7)</th>
                    <th className="px-4 py-3.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredInvoices.map((inv) => {
                    const statusKey = inv.status.toLowerCase();
                    const statusMeta = INVOICE_STATUS_META[statusKey] ?? {
                      label: inv.status,
                      badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
                    };
                    const isPending = statusKey === 'pending';

                    return (
                      <tr key={inv.id} className="transition-colors hover:bg-slate-50/70">
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => setDetailInvoice(inv)}
                            className="text-left font-bold text-slate-900 hover:text-emerald-700"
                          >
                            {inv.invoiceNumber}
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-emerald-300">
                              {getInitials(inv.memberName)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">
                                {inv.memberName ?? 'Hội viên'}
                              </p>
                              <p className="font-mono text-xs text-slate-500">
                                {inv.memberCode ?? '—'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">{inv.packageName ?? 'Gói hội viên'}</td>
                        <td className="px-4 py-3.5 font-bold text-slate-900 tabular-nums">
                          {formatVnd(inv.totalAmount)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            {formatPaymentMethod(inv.paymentMethod)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                          {formatDateTimeVn(inv.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isPending ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openCollectModal(inv)}
                                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                                >
                                  <Banknote className="h-3.5 w-3.5" />
                                  Thu tiền
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openCancelModal(inv)}
                                  title="Hủy hóa đơn"
                                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                                >
                                  <Ban className="h-3.5 w-3.5" />
                                  Hủy
                                </button>
                              </>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => setDetailInvoice(inv)}
                              title="Xem chi tiết"
                              className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={printingId === inv.id}
                              onClick={() => void handlePrintReceipt(inv.id)}
                              title="In biên nhận"
                              className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                            >
                              {printingId === inv.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Printer className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {!loadingInvoices && totalCount > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
              <p className="text-xs text-slate-600">
                Tổng {totalCount} hóa đơn · Trang <span className="font-bold text-slate-900">{page}</span> /{' '}
                {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  ‹ Trước
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  Sau ›
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        /* Pending Subscriptions Tab */
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {loadingPending ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
              Đang tải gói chờ thanh toán...
            </div>
          ) : filteredPendingSubs.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <CreditCard className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-bold text-slate-800">Không có gói đăng ký nào đang chờ thanh toán</p>
              <p className="mt-1 text-xs text-slate-500">
                Các gói mới được hội viên đăng ký hoặc lễ tân tạo sẽ xuất hiện tại đây để lập hóa đơn thu tiền.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredPendingSubs.map((sub) => {
                const isBusy = creatingSubId === sub.subscriptionId;
                return (
                  <div
                    key={sub.subscriptionId}
                    className="flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-slate-900">{sub.memberName}</p>
                        {sub.memberCode ? (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                            {sub.memberCode}
                          </span>
                        ) : null}
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                          {sub.existingInvoiceId ? `Đã có HĐ (${sub.existingInvoiceStatus ?? 'pending'})` : 'Chưa lập hóa đơn'}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-700">
                        {sub.packageName ?? sub.packageId ?? 'Gói hội viên'} ·{' '}
                        {sub.billingPeriod === 'yearly' ? 'Theo năm' : 'Theo tháng'}
                      </p>
                      <p className="text-xs text-slate-500">
                        Hiệu lực dự kiến: {formatDateOnlyVn(sub.startDate)} → {formatDateOnlyVn(sub.endDate)} · Phương thức ưu tiên:{' '}
                        {formatPaymentMethod(sub.preferredPaymentMethod)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-lg font-black text-emerald-700 tabular-nums">
                        {formatVnd(sub.totalAmount)}
                      </p>
                      {sub.existingInvoiceId ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCollectExistingFromSub(sub)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Banknote className="h-3.5 w-3.5" />}
                          Thu tiền ngay
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCreateInvoiceForSub(sub)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-slate-800 disabled:opacity-60"
                        >
                          {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FilePlus2 className="h-3.5 w-3.5" />}
                          Lập hóa đơn & Thu tiền
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Invoice Detail Modal */}
      {detailInvoice ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailInvoice(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-detail-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
              <div>
                <p className="text-xs font-bold tracking-wider text-emerald-700 uppercase">Chi tiết hóa đơn</p>
                <h2 id="invoice-detail-title" className="mt-0.5 text-xl font-black text-slate-900">
                  {detailInvoice.invoiceNumber}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailInvoice(null)}
                aria-label="Đóng chi tiết hóa đơn"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <p className="text-xs text-slate-500">Hội viên</p>
                  <p className="font-bold text-slate-900">{detailInvoice.memberName ?? 'Hội viên'}</p>
                  <p className="font-mono text-xs text-slate-500">{detailInvoice.memberCode ?? '—'}</p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    INVOICE_STATUS_META[detailInvoice.status.toLowerCase()]?.badgeClass ??
                    'bg-slate-100 text-slate-700'
                  }`}
                >
                  {INVOICE_STATUS_META[detailInvoice.status.toLowerCase()]?.label ?? detailInvoice.status}
                </span>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <dt className="text-xs text-slate-500">Gói tập</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {detailInvoice.packageName ?? 'Gói hội viên'}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <dt className="text-xs text-slate-500">Phương thức</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {formatPaymentMethod(detailInvoice.paymentMethod)}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <dt className="text-xs text-slate-500">Ngày lập (UTC+7)</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {formatDateTimeVn(detailInvoice.createdAt)}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <dt className="text-xs text-slate-500">Thanh toán lúc</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {formatDateTimeVn(detailInvoice.paidAt)}
                  </dd>
                </div>
              </dl>

              {detailInvoice.gatewayTransactionReference ? (
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs">
                  <span className="text-slate-500">Mã tham chiếu giao dịch: </span>
                  <span className="font-mono font-semibold text-slate-900">
                    {detailInvoice.gatewayTransactionReference}
                  </span>
                </div>
              ) : null}

              {detailInvoice.note ? (
                <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs text-slate-700">
                  <span className="font-semibold">Ghi chú: </span>
                  {detailInvoice.note}
                </div>
              ) : null}

              <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-4">
                <span className="text-sm font-bold text-slate-900">Tổng thanh toán</span>
                <span className="text-2xl font-black text-emerald-700 tabular-nums">
                  {formatVnd(detailInvoice.totalAmount)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4">
              <div className="flex flex-wrap gap-2">
                {detailInvoice.status.toLowerCase() === 'pending' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openCollectModal(detailInvoice)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Banknote className="h-3.5 w-3.5" />
                      Xác nhận thu tiền
                    </button>
                    <button
                      type="button"
                      onClick={() => openCancelModal(detailInvoice)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Hủy hóa đơn
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  disabled={printingId === detailInvoice.id}
                  onClick={() => void handlePrintReceipt(detailInvoice.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  In biên nhận
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDetailInvoice(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Đóng
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {/* Collect Payment Modal */}
      {collectTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !collecting) setCollectTarget(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="collect-invoice-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-bold tracking-wider text-emerald-700 uppercase">Xác nhận thu tiền</p>
                <h2 id="collect-invoice-title" className="text-lg font-bold text-slate-900">
                  {collectTarget.invoiceNumber}
                </h2>
              </div>
              <button
                type="button"
                disabled={collecting}
                onClick={() => setCollectTarget(null)}
                aria-label="Đóng hộp thoại thu tiền"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCollectSubmit} className="mt-4 space-y-4">
              {collectError ? <AlertBanner variant="error" message={collectError} /> : null}

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm">
                <p className="font-semibold text-slate-900">
                  {collectTarget.memberName ?? 'Hội viên'} · {collectTarget.packageName ?? 'Gói hội viên'}
                </p>
                <p className="mt-1 text-xl font-black text-emerald-700 tabular-nums">
                  {formatVnd(collectTarget.totalAmount)}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Phương thức thanh toán <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: 'cash', label: 'Tiền mặt tại quầy' },
                      { value: 'bank_transfer', label: 'Chuyển khoản' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCollectMethod(opt.value)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                        collectMethod === opt.value
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Ghi chú thu ngân</label>
                <textarea
                  rows={2}
                  value={collectNote}
                  onChange={(e) => setCollectNote(e.target.value)}
                  placeholder="VD: Đã nhận đủ tiền mặt tại quầy lễ tân..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={collecting}
                  onClick={() => setCollectTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={collecting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {collecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  {collecting ? 'Đang xử lý...' : 'Xác nhận đã thu'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {/* Cancel Invoice Modal */}
      {cancelTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !cancelling) setCancelTarget(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-invoice-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-bold tracking-wider text-rose-600 uppercase">Hủy hóa đơn</p>
                <h2 id="cancel-invoice-title" className="text-lg font-bold text-slate-900">
                  {cancelTarget.invoiceNumber}
                </h2>
              </div>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setCancelTarget(null)}
                aria-label="Đóng hộp thoại hủy hóa đơn"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCancelSubmit} className="mt-4 space-y-4">
              {cancelError ? <AlertBanner variant="error" message={cancelError} /> : null}

              <p className="text-sm text-slate-600">
                Bạn có chắc muốn hủy hóa đơn <strong className="text-slate-900">{cancelTarget.invoiceNumber}</strong>{' '}
                ({formatVnd(cancelTarget.totalAmount)})?
              </p>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Lý do hủy (tùy chọn)</label>
                <textarea
                  rows={2}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="VD: Khách đổi gói khác hoặc hủy giao dịch..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setCancelTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {cancelling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />}
                  {cancelling ? 'Đang hủy...' : 'Xác nhận hủy'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  );
}
