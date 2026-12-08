import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiProblemAlert } from '@/components/ui/ApiProblemAlert';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useAuth } from '@/features/auth';
import { membershipApi, type SubscriptionItem } from '@/features/memberships/api/membershipApi';
import { FRONT_DESK_ROLES, USER_ROLES } from '@/lib/roles';
import { paymentsApi, type InvoiceItem, type PaymentMethod, type PendingSubscription } from '../api/paymentsApi';

const pageSize = 20;
const fieldClass = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';

function money(amount: number) {
  return `${amount.toLocaleString('vi-VN')} ₫`;
}

function dateTime(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function statusLabel(status: string) {
  switch (status.toLowerCase()) {
    case 'pending': return 'Chờ thanh toán';
    case 'completed': return 'Đã thanh toán';
    case 'cancelled': return 'Đã hủy';
    case 'failed': return 'Thất bại';
    default: return status;
  }
}

export function PaymentsModulePage() {
  const { role } = useAuth();
  const isMember = role === USER_ROLES.MEMBER;
  const isFrontDesk = role !== null && FRONT_DESK_ROLES.includes(role);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [mySubscriptions, setMySubscriptions] = useState<SubscriptionItem[]>([]);
  const [pendingSubscriptions, setPendingSubscriptions] = useState<PendingSubscription[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [methodByInvoice, setMethodByInvoice] = useState<Record<string, PaymentMethod>>({});
  const [noteByInvoice, setNoteByInvoice] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError(null);
    try {
      if (isMember) {
        const [history, subscriptions] = await Promise.all([
          paymentsApi.getMyInvoices(),
          membershipApi.getMySubscriptions(),
        ]);
        setInvoices(history);
        setMySubscriptions(subscriptions);
        setTotalPages(1);
      } else if (isFrontDesk) {
        const [result, pending] = await Promise.all([
          paymentsApi.listInvoices({ status: statusFilter || undefined, page, pageSize }),
          paymentsApi.getPendingSubscriptions(),
        ]);
        setInvoices(result.items);
        setTotalPages(Math.max(1, result.totalPages));
        setPendingSubscriptions(pending);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [isFrontDesk, isMember, page, statusFilter]);

  useEffect(() => { void load(); }, [load]);

  const runAction = async (key: string, action: () => Promise<unknown>, message: string) => {
    setBusyKey(key);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(message);
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBusyKey(null);
    }
  };

  const memberPending = useMemo(() => mySubscriptions.filter(
    (subscription) => subscription.paymentStatus.toLowerCase() === 'pending',
  ), [mySubscriptions]);

  const createInvoice = (subscriptionId: string) => runAction(
    `create-${subscriptionId}`,
    () => paymentsApi.createInvoice(subscriptionId),
    'Đã tạo hóa đơn. Hội viên có thể xem hóa đơn tại đây; thanh toán được xác nhận sau qua quầy hoặc cổng thanh toán.',
  );

  const collect = (invoice: InvoiceItem) => runAction(
    `collect-${invoice.id}`,
    () => paymentsApi.collectInvoice(invoice.id, methodByInvoice[invoice.id] ?? 'cash', noteByInvoice[invoice.id]?.trim() || null),
    `Đã ghi nhận thanh toán hóa đơn ${invoice.invoiceNumber} và kích hoạt subscription.`,
  );

  const cancel = (invoice: InvoiceItem) => {
    const reason = window.prompt(`Lý do hủy hóa đơn ${invoice.invoiceNumber}:`);
    if (reason === null) return;
    void runAction(`cancel-${invoice.id}`, () => paymentsApi.cancelInvoice(invoice.id, reason.trim() || null), 'Đã hủy hóa đơn.');
  };

  const openReceipt = async (invoice: InvoiceItem) => {
    setError(null);
    setBusyKey(`receipt-${invoice.id}`);
    const receiptWindow = window.open('', '_blank');
    if (!receiptWindow) {
      setBusyKey(null);
      setError(new Error('Trình duyệt đã chặn cửa sổ biên nhận. Hãy cho phép cửa sổ bật lên rồi thử lại.'));
      return;
    }
    receiptWindow.opener = null;
    try {
      const blob = await paymentsApi.getReceipt(invoice.id);
      const url = URL.createObjectURL(blob);
      receiptWindow.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      receiptWindow.close();
      setError(err);
    } finally {
      setBusyKey(null);
    }
  };

  if (loading) return <LoadingScreen />;

  const activeInvoiceBySubscription = new Map(
    invoices.filter((invoice) => invoice.subscriptionId && ['pending', 'completed'].includes(invoice.status.toLowerCase()))
      .map((invoice) => [invoice.subscriptionId as string, invoice]),
  );

  return <div className="mx-auto max-w-6xl space-y-5">
    <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <p className="text-xs font-bold tracking-widest text-teal-700 uppercase">Flow 3 · Thanh toán</p>
      <h1 className="mt-1 text-2xl font-bold text-slate-900">Hóa đơn & thanh toán</h1>
      <p className="mt-1 text-sm text-slate-600">Theo dõi hóa đơn và trạng thái thanh toán gói tập.</p>
    </header>

    {error !== null && <ApiProblemAlert error={error} fallback="Không thể tải hoặc cập nhật dữ liệu thanh toán." />}
    {notice && <AlertBanner variant="success" message={notice} />}

    {isMember && <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div><h2 className="font-bold text-slate-900">Subscription chờ thanh toán</h2><p className="text-sm text-slate-600">Tạo hóa đơn từ subscription pending. Thanh toán sẽ được xác nhận sau qua quầy hoặc cổng thanh toán.</p></div>
      {memberPending.length === 0 ? <p className="text-sm text-slate-500">Không có subscription nào đang chờ thanh toán.</p> : memberPending.map((subscription) => {
        const invoice = activeInvoiceBySubscription.get(subscription.id);
        return <div key={subscription.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="font-semibold text-slate-900">{subscription.packageName ?? subscription.packageId ?? 'Gói tập'}</p><p className="text-sm text-slate-600">{money(subscription.totalAmount)} · {subscription.billingPeriod ?? '—'} · {invoice ? statusLabel(invoice.status) : 'Chưa có hóa đơn'}</p></div>
          {invoice ? <button type="button" onClick={() => void openReceipt(invoice)} disabled={busyKey !== null} className={`${fieldClass} font-semibold text-teal-800 disabled:opacity-50`}>Xem hóa đơn</button> : <button type="button" onClick={() => void createInvoice(subscription.id)} disabled={busyKey !== null} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busyKey === `create-${subscription.id}` ? 'Đang tạo...' : 'Tạo hóa đơn'}</button>}
        </div>;
      })}
    </section>}

    {isFrontDesk && <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div><h2 className="font-bold text-slate-900">Subscription chờ thu tiền</h2><p className="text-sm text-slate-600">Tạo hóa đơn nếu chưa có, sau đó thu tiền và kích hoạt gói.</p></div>
      {pendingSubscriptions.length === 0 ? <p className="text-sm text-slate-500">Không có subscription chờ thanh toán.</p> : pendingSubscriptions.map((subscription) => <div key={subscription.subscriptionId} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div><p className="font-semibold text-slate-900">{subscription.memberName} {subscription.memberCode ? <span className="font-mono text-xs text-slate-500">· {subscription.memberCode}</span> : null}</p><p className="text-sm text-slate-600">{subscription.packageName ?? subscription.packageId ?? 'Gói tập'} · {money(subscription.totalAmount)} · {subscription.billingPeriod ?? '—'}</p></div>
        {subscription.existingInvoiceId ? <p className="text-sm text-slate-600">Hóa đơn đã có · {statusLabel(subscription.existingInvoiceStatus ?? 'pending')}</p> : <button type="button" onClick={() => void createInvoice(subscription.subscriptionId)} disabled={busyKey !== null} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busyKey === `create-${subscription.subscriptionId}` ? 'Đang tạo...' : 'Tạo hóa đơn'}</button>}
      </div>)}
    </section>}

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="font-bold text-slate-900">{isMember ? 'Lịch sử hóa đơn của tôi' : 'Danh sách hóa đơn'}</h2><p className="text-sm text-slate-600">{isMember ? 'Chỉ hiển thị hóa đơn thuộc tài khoản của bạn.' : 'Lọc theo trạng thái và xử lý các hóa đơn gói tập.'}</p></div>
        {isFrontDesk && <select aria-label="Lọc trạng thái hóa đơn" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} className={fieldClass}><option value="">Tất cả trạng thái</option><option value="pending">Chờ thanh toán</option><option value="completed">Đã thanh toán</option><option value="cancelled">Đã hủy</option><option value="failed">Thất bại</option></select>}
      </div>
      {invoices.length === 0 ? <p className="p-5 text-sm text-slate-500">Chưa có hóa đơn.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Mã hóa đơn</th>{isFrontDesk && <th className="px-4 py-3">Hội viên</th>}<th className="px-4 py-3">Gói tập</th><th className="px-4 py-3">Số tiền</th><th className="px-4 py-3">Trạng thái</th><th className="px-4 py-3">Ngày tạo</th><th className="px-4 py-3">Thao tác</th></tr></thead><tbody className="divide-y divide-slate-100">{invoices.map((invoice) => <tr key={invoice.id}>
        <td className="px-4 py-3 font-mono text-xs">{invoice.invoiceNumber}</td>{isFrontDesk && <td className="px-4 py-3">{invoice.memberName ?? 'Hóa đơn cũ'}{invoice.memberCode ? <span className="block text-xs text-slate-500">{invoice.memberCode}</span> : null}</td>}<td className="px-4 py-3">{invoice.packageName ?? (invoice.subscriptionId ? 'Gói tập' : 'Hóa đơn khác')}</td><td className="px-4 py-3 font-semibold">{money(invoice.totalAmount)}</td><td className="px-4 py-3">{statusLabel(invoice.status)}</td><td className="px-4 py-3">{dateTime(invoice.createdAt)}</td><td className="px-4 py-3"><div className="flex min-w-64 flex-wrap items-center gap-2">
          {isFrontDesk && invoice.status.toLowerCase() === 'pending' && invoice.subscriptionId && <><select aria-label={`Phương thức thanh toán ${invoice.invoiceNumber}`} value={methodByInvoice[invoice.id] ?? 'cash'} onChange={(event) => setMethodByInvoice((current) => ({ ...current, [invoice.id]: event.target.value as PaymentMethod }))} className={`${fieldClass} py-1.5`}><option value="cash">Tiền mặt</option><option value="bank_transfer">Chuyển khoản</option></select><button type="button" onClick={() => void collect(invoice)} disabled={busyKey !== null} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Thu tiền</button></>}
          {invoice.status.toLowerCase() === 'pending' && <button type="button" onClick={() => cancel(invoice)} disabled={busyKey !== null} className={`${fieldClass} py-1.5 text-xs text-rose-700 disabled:opacity-50`}>Hủy</button>}
          <button type="button" onClick={() => void openReceipt(invoice)} disabled={busyKey !== null} className={`${fieldClass} py-1.5 text-xs text-teal-800 disabled:opacity-50`}>{busyKey === `receipt-${invoice.id}` ? 'Đang tải...' : 'Biên nhận'}</button>
        </div>{isFrontDesk && invoice.status.toLowerCase() === 'pending' && invoice.subscriptionId && <input aria-label={`Ghi chú ${invoice.invoiceNumber}`} value={noteByInvoice[invoice.id] ?? ''} onChange={(event) => setNoteByInvoice((current) => ({ ...current, [invoice.id]: event.target.value }))} maxLength={500} placeholder="Ghi chú (không bắt buộc)" className={`${fieldClass} mt-2 w-full py-1.5`} />}</td>
      </tr>)}</tbody></table></div>}
      {isFrontDesk && totalPages > 1 && <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-sm"><span>Trang {page} / {totalPages}</span><div className="flex gap-2"><button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || loading} className={`${fieldClass} disabled:opacity-50`}>Trước</button><button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages || loading} className={`${fieldClass} disabled:opacity-50`}>Sau</button></div></div>}
    </section>
  </div>;
}
