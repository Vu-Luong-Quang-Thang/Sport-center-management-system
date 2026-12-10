import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banknote, CheckCircle2, CreditCard, FileText, LoaderCircle, Printer, RefreshCw, Search, ShieldCheck, WalletCards, XCircle } from 'lucide-react';
import { ApiProblemAlert } from '@/components/ui/ApiProblemAlert';
import { useAuth } from '@/features/auth';
import { membershipApi, type SubscriptionItem } from '@/features/memberships';
import { FRONT_DESK_ROLES, USER_ROLES } from '@/lib/roles';
import { paymentApi } from '../api/paymentApi';
import type { InvoiceItem, PendingSubscriptionItem } from '../types/payment';

type Tab = 'invoices' | 'pending';
type CollectState = { invoice: InvoiceItem; paymentMethod: 'cash' | 'bank_transfer'; note: string } | null;
const formatVnd = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
const formatDate = (value: string | null) => value ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';
const normalizeStatus = (value: string) => value.trim().toLowerCase();

export function PaymentsModulePage() {
  const { role, user } = useAuth();
  const isMember = role === USER_ROLES.MEMBER;
  const canCollect = role ? FRONT_DESK_ROLES.includes(role) : false;
  const [tab, setTab] = useState<Tab>('invoices');
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [pending, setPending] = useState<PendingSubscriptionItem[]>([]);
  const [memberSubscriptions, setMemberSubscriptions] = useState<SubscriptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [collectState, setCollectState] = useState<CollectState>(null);

  const loadData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      if (isMember) {
        const [invoiceItems, subscriptions] = await Promise.all([paymentApi.getMyInvoices(), membershipApi.getMySubscriptions()]);
        setInvoices(invoiceItems); setMemberSubscriptions(subscriptions); setPending([]);
      } else {
        const [invoicePage, pendingItems] = await Promise.all([paymentApi.listInvoices(), paymentApi.getPendingSubscriptions()]);
        setInvoices(invoicePage.items); setPending(pendingItems); setMemberSubscriptions([]);
      }
    } catch (err) { setError(err); } finally { setLoading(false); }
  }, [isMember]);

  useEffect(() => { void loadData(); }, [loadData]);
  useEffect(() => {
    const callbackStatus = new URLSearchParams(window.location.search).get('status');
    if (callbackStatus === 'completed') setNotice('Thanh toán VNPay đã được xác nhận thành công.');
    if (callbackStatus === 'failed') setError(new Error('Thanh toán VNPay không thành công hoặc đã bị hủy.'));
  }, []);

  const pendingMemberSubscriptions = useMemo(() => memberSubscriptions.filter((item) => normalizeStatus(item.paymentStatus) !== 'completed' && !item.isActive), [memberSubscriptions]);
  const filteredInvoices = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase('vi');
    return invoices.filter((item) => (!status || normalizeStatus(item.status) === status) && (!keyword || [item.invoiceNumber, item.memberName, item.memberCode, item.packageName].filter(Boolean).some((value) => value!.toLocaleLowerCase('vi').includes(keyword))));
  }, [invoices, query, status]);
  const completedCount = invoices.filter((item) => normalizeStatus(item.status) === 'completed').length;
  const pendingCount = invoices.filter((item) => normalizeStatus(item.status) === 'pending').length;
  const completedRevenue = invoices.filter((item) => normalizeStatus(item.status) === 'completed').reduce((sum, item) => sum + item.totalAmount, 0);

  async function runAction(id: string, action: () => Promise<unknown>, message: string) {
    setBusyId(id); setError(null); setNotice(null);
    try { await action(); setNotice(message); await loadData(); } catch (err) { setError(err); } finally { setBusyId(null); }
  }

  const createInvoice = (subscriptionId: string) => runAction(subscriptionId, () => paymentApi.createInvoice(subscriptionId), 'Đã lập hóa đơn chờ thanh toán.');
  const startOnlinePayment = async (invoice: InvoiceItem) => {
    setBusyId(invoice.id); setError(null);
    try { const result = await paymentApi.createOnlinePayment(invoice.id); window.location.assign(result.url); } catch (err) { setError(err); setBusyId(null); }
  };
  const printReceipt = async (invoice: InvoiceItem) => {
    setBusyId(invoice.id); setError(null);
    try { const blob = await paymentApi.getReceipt(invoice.id); const url = URL.createObjectURL(blob); const opened = window.open(url, '_blank', 'noopener,noreferrer'); if (!opened) setNotice('Trình duyệt đã chặn cửa sổ biên nhận. Hãy cho phép pop-up và thử lại.'); window.setTimeout(() => URL.revokeObjectURL(url), 60_000); } catch (err) { setError(err); } finally { setBusyId(null); }
  };

  return <div className="space-y-6">
    <header className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 p-6 text-white shadow-xl sm:p-8"><div className="absolute -top-24 -right-16 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl" /><div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center"><div><span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300"><ShieldCheck className="h-3.5 w-3.5" />Thanh toán bảo mật · Flow 3</span><h1 className="mt-4 text-3xl font-black tracking-tight">{isMember ? 'Thanh toán & Hóa đơn của tôi' : 'Quản lý thanh toán tại quầy'}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{isMember ? `Xin chào ${user?.fullName ?? 'Hội viên'}, theo dõi hóa đơn và thanh toán gói tập bằng VNPay.` : 'Lập hóa đơn cho gói đang chờ, xác nhận thu tiền và in biên nhận trực tiếp từ hệ thống.'}</p></div><button type="button" onClick={() => void loadData()} disabled={loading} className="inline-flex self-start items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/15 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Làm mới</button></div></header>
    {error !== null ? <ApiProblemAlert error={error} fallback="Không thể xử lý dữ liệu thanh toán." /> : null}
    {notice ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">{notice}</div> : null}

    <section className="grid gap-4 sm:grid-cols-3"><StatCard label="Đã thanh toán" value={`${completedCount} hóa đơn`} icon={CheckCircle2} /><StatCard label="Chờ thanh toán" value={`${pendingCount} hóa đơn`} icon={WalletCards} /><StatCard label={isMember ? 'Tổng đã thanh toán' : 'Doanh thu trong danh sách'} value={formatVnd(completedRevenue)} icon={Banknote} /></section>

    <nav className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs"><TabButton active={tab === 'invoices'} onClick={() => setTab('invoices')} icon={FileText}>Hóa đơn</TabButton><TabButton active={tab === 'pending'} onClick={() => setTab('pending')} icon={CreditCard}>{isMember ? 'Gói chờ lập hóa đơn' : 'Gói chờ thanh toán'}</TabButton></nav>

    {tab === 'invoices' ? <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"><div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-xl font-black text-slate-950">Danh sách hóa đơn</h2><p className="mt-1 text-sm text-slate-600">Theo dõi trạng thái, phương thức và biên nhận giao dịch.</p></div><div className="flex flex-col gap-2 sm:flex-row"><label className="relative"><Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm hóa đơn..." className="rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-emerald-500" /></label><select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="">Mọi trạng thái</option><option value="pending">Chờ thanh toán</option><option value="completed">Đã thanh toán</option><option value="cancelled">Đã hủy</option></select></div></div><InvoiceList loading={loading} invoices={filteredInvoices} busyId={busyId} canCollect={canCollect} onCollect={setCollectState} onOnlinePayment={(item) => void startOnlinePayment(item)} onCancel={(item) => void runAction(item.id, () => paymentApi.cancelInvoice(item.id, 'Hủy từ cổng thanh toán'), 'Đã hủy hóa đơn.')} onPrint={(item) => void printReceipt(item)} /></section> : null}
    {tab === 'pending' ? <PendingPanel loading={loading} isMember={isMember} pending={pending} memberSubscriptions={pendingMemberSubscriptions} busyId={busyId} onCreate={(id) => void createInvoice(id)} /> : null}
    {collectState ? <CollectModal state={collectState} busy={busyId === collectState.invoice.id} onChange={setCollectState} onClose={() => setCollectState(null)} onConfirm={() => void runAction(collectState.invoice.id, () => paymentApi.collectInvoice(collectState.invoice.id, collectState.paymentMethod, collectState.note), 'Đã thu tiền và kích hoạt gói tập.').then(() => setCollectState(null))} /> : null}
  </div>;
}

function InvoiceList({ loading, invoices, busyId, canCollect, onCollect, onOnlinePayment, onCancel, onPrint }: { loading: boolean; invoices: InvoiceItem[]; busyId: string | null; canCollect: boolean; onCollect: (value: CollectState) => void; onOnlinePayment: (item: InvoiceItem) => void; onCancel: (item: InvoiceItem) => void; onPrint: (item: InvoiceItem) => void }) {
  if (loading) return <Loading />;
  if (invoices.length === 0) return <Empty text="Chưa có hóa đơn phù hợp." />;
  return <div className="divide-y divide-slate-100">{invoices.map((item) => { const invoiceStatus = normalizeStatus(item.status); const isPending = invoiceStatus === 'pending'; return <article key={item.id} className="p-5 transition hover:bg-slate-50/70"><div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-mono text-sm font-black text-slate-950">{item.invoiceNumber}</h3><StatusBadge status={item.status} /></div><p className="mt-1 text-sm font-semibold text-slate-800">{item.packageName ?? 'Gói hội viên'}{item.memberName ? ` · ${item.memberName}` : ''}</p><p className="mt-1 text-xs text-slate-500">Lập lúc {formatDate(item.createdAt)} · {item.paymentMethod ? methodLabel(item.paymentMethod) : 'Chưa chọn phương thức'}</p></div><div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center"><p className="text-lg font-black text-emerald-700">{formatVnd(item.totalAmount)}</p><div className="flex flex-wrap gap-2">{isPending ? <button type="button" disabled={busyId === item.id} onClick={() => onOnlinePayment(item)} className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Thanh toán VNPay</button> : null}{isPending && canCollect ? <button type="button" onClick={() => onCollect({ invoice: item, paymentMethod: 'cash', note: '' })} className="rounded-xl border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-800">Thu tại quầy</button> : null}{isPending ? <button type="button" disabled={busyId === item.id} onClick={() => onCancel(item)} className="rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">Hủy</button> : null}{invoiceStatus === 'completed' ? <button type="button" disabled={busyId === item.id} onClick={() => onPrint(item)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700"><Printer className="h-3.5 w-3.5" />Biên nhận</button> : null}</div></div></div></article>; })}</div>;
}

function PendingPanel({ loading, isMember, pending, memberSubscriptions, busyId, onCreate }: { loading: boolean; isMember: boolean; pending: PendingSubscriptionItem[]; memberSubscriptions: SubscriptionItem[]; busyId: string | null; onCreate: (id: string) => void }) {
  if (loading) return <Loading />;
  const items = isMember ? memberSubscriptions.map((item) => ({ id: item.id, member: 'Gói của tôi', code: '', packageName: item.packageName ?? item.packageId ?? 'Gói hội viên', amount: item.totalAmount, period: item.billingPeriod, existingInvoiceId: null as string | null })) : pending.map((item) => ({ id: item.subscriptionId, member: item.memberName, code: item.memberCode ?? '', packageName: item.packageName ?? item.packageId ?? 'Gói hội viên', amount: item.totalAmount, period: item.billingPeriod, existingInvoiceId: item.existingInvoiceId }));
  if (items.length === 0) return <Empty text="Không có gói đăng ký đang chờ thanh toán." />;
  return <section className="grid gap-4 md:grid-cols-2">{items.map((item) => <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold tracking-wider text-emerald-700 uppercase">{item.member}{item.code ? ` · ${item.code}` : ''}</p><h2 className="mt-1 text-lg font-black text-slate-950">{item.packageName}</h2><p className="mt-1 text-sm text-slate-500">Chu kỳ: {item.period ?? 'Chưa xác định'}</p></div><CreditCard className="h-6 w-6 text-emerald-600" /></div><p className="mt-5 text-2xl font-black text-slate-950">{formatVnd(item.amount)}</p>{item.existingInvoiceId ? <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Đã có hóa đơn chờ xử lý.</p> : <button type="button" disabled={busyId === item.id} onClick={() => onCreate(item.id)} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busyId === item.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}Lập hóa đơn</button>}</article>)}</section>;
}

function CollectModal({ state, busy, onChange, onClose, onConfirm }: { state: NonNullable<CollectState>; busy: boolean; onChange: (value: CollectState) => void; onClose: () => void; onConfirm: () => void }) { return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"><section role="dialog" aria-modal="true" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"><h2 className="text-xl font-black text-slate-950">Xác nhận thu tiền tại quầy</h2><p className="mt-2 text-sm text-slate-600">{state.invoice.invoiceNumber} · <strong>{formatVnd(state.invoice.totalAmount)}</strong></p><label className="mt-5 block text-sm font-bold text-slate-700">Phương thức<select value={state.paymentMethod} onChange={(event) => onChange({ ...state, paymentMethod: event.target.value as 'cash' | 'bank_transfer' })} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"><option value="cash">Tiền mặt</option><option value="bank_transfer">Chuyển khoản tại quầy</option></select></label><label className="mt-4 block text-sm font-bold text-slate-700">Ghi chú<textarea rows={3} value={state.note} onChange={(event) => onChange({ ...state, note: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label><div className="mt-6 flex justify-end gap-3"><button type="button" onClick={onClose} disabled={busy} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700">Đóng</button><button type="button" onClick={onConfirm} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Banknote className="h-4 w-4" />}Xác nhận đã thu</button></div></section></div>; }
function StatCard({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Banknote }) { return <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"><div className="flex items-center justify-between"><p className="text-xs font-bold tracking-wider text-slate-500 uppercase">{label}</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Icon className="h-4.5 w-4.5" /></span></div><p className="mt-3 text-2xl font-black text-slate-950">{value}</p></article>; }
function TabButton({ active, onClick, icon: Icon, children }: { active: boolean; onClick: () => void; icon: typeof FileText; children: string }) { return <button type="button" onClick={onClick} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold ${active ? 'bg-slate-950 text-white' : 'text-slate-600 hover:bg-slate-100'}`}><Icon className="h-4 w-4" />{children}</button>; }
function StatusBadge({ status }: { status: string }) { const normalized = normalizeStatus(status); const style = normalized === 'completed' ? 'bg-emerald-100 text-emerald-800' : normalized === 'pending' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'; const label = normalized === 'completed' ? 'Đã thanh toán' : normalized === 'pending' ? 'Chờ thanh toán' : normalized === 'cancelled' ? 'Đã hủy' : status; return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${style}`}>{label}</span>; }
function methodLabel(value: string) { return normalizeStatus(value) === 'cash' ? 'Tiền mặt' : normalizeStatus(value) === 'bank_transfer' ? 'Chuyển khoản / VNPay' : value; }
function Loading() { return <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-14 text-sm font-semibold text-slate-500"><LoaderCircle className="h-5 w-5 animate-spin text-emerald-600" />Đang tải dữ liệu thanh toán...</div>; }
function Empty({ text }: { text: string }) { return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center"><XCircle className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-600">{text}</p></div>; }
