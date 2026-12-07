import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarCheck2, CalendarRange, LoaderCircle, RefreshCw, Search, UserRoundCog } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { ApiError } from '@/lib/apiClient';
import { FRONT_DESK_ROLES, USER_ROLES, normalizeRole } from '@/lib/roles';
import { bookingApi } from '../api/bookingApi';
import { BookingStatusBadge } from '../components/BookingStatusBadge';
import { ClassCard } from '../components/ClassCard';
import { BookingOutcome, type AvailableClass, type ScheduleEntry, type UserDirectoryEntry } from '../types/booking';

type Tab = 'classes' | 'schedule' | 'assisted';
type Notice = { kind: 'success' | 'error'; message: string } | null;

const outcomeMessages: Record<BookingOutcome, string> = {
  [BookingOutcome.Confirmed]: 'Đặt lớp thành công.', [BookingOutcome.Waitlisted]: 'Lớp đã đủ chỗ. Bạn đã được thêm vào danh sách chờ.',
  [BookingOutcome.AlreadyBooked]: 'Bạn đã đặt lớp này trước đó.', [BookingOutcome.AlreadyWaitlisted]: 'Bạn đã có trong danh sách chờ của lớp này.',
  [BookingOutcome.ClassNotFound]: 'Không tìm thấy lớp học.', [BookingOutcome.ClassUnavailable]: 'Lớp không còn khả dụng để đặt hoặc hủy.',
  [BookingOutcome.BookingNotFound]: 'Không tìm thấy lượt đặt lớp cần hủy.', [BookingOutcome.Cancelled]: 'Đã hủy đặt lớp thành công.',
};

const errorMessage = (error: unknown) => {
  if (error instanceof ApiError) {
    const outcome = (error.problem as (typeof error.problem & { outcome?: BookingOutcome }) | undefined)?.outcome;
    if (outcome !== undefined) return outcomeMessages[outcome];
    return error.message;
  }
  return 'Đã xảy ra lỗi không xác định.';
};
const formatDateTime = (value: string) => new Intl.DateTimeFormat('vi-VN', {
  weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
}).format(new Date(value));

export function EnrollmentModulePage() {
  const { role } = useAuth();
  const [tab, setTab] = useState<Tab>(role === USER_ROLES.MEMBER || role === USER_ROLES.RECEPTIONIST ? 'classes' : 'schedule');
  const [classes, setClasses] = useState<AvailableClass[]>([]);
  const [members, setMembers] = useState<UserDirectoryEntry[]>([]);
  const [schedule, setSchedule] = useState<ScheduleEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyClassId, setBusyClassId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [memberId, setMemberId] = useState('');
  const [classId, setClassId] = useState('');
  const [subscriptionId, setSubscriptionId] = useState('');

  const canBookSelf = role === USER_ROLES.MEMBER;
  const canAssist = role ? FRONT_DESK_ROLES.includes(role) : false;
  const hasSchedule = role !== USER_ROLES.RECEPTIONIST;

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      setClasses(await bookingApi.getAvailableClasses({
        from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
        to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
      }));
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) });
    } finally { setLoading(false); }
  }, [from, to]);

  const loadSchedule = useCallback(async () => {
    if (!hasSchedule) return;
    setLoading(true);
    setNotice(null);
    try {
      if (role === USER_ROLES.MEMBER) setSchedule(await bookingApi.getMemberSchedule());
      else if (role === USER_ROLES.COACH) setSchedule(await bookingApi.getCoachSchedule());
      else if (role === USER_ROLES.CENTER_MANAGER) setSchedule(await bookingApi.getManagerSchedule());
      else setSchedule([]);
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) });
    } finally { setLoading(false); }
  }, [hasSchedule, role]);

  const loadAssistedOptions = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const [availableClasses, users] = await Promise.all([
        bookingApi.getAvailableClasses(),
        bookingApi.getUsers(),
      ]);
      setClasses(availableClasses);
      setMembers(users.filter((user) => user.isActive && normalizeRole(user.role) === USER_ROLES.MEMBER));
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) });
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (tab === 'classes') void loadClasses();
    if (tab === 'schedule') void loadSchedule();
    if (tab === 'assisted') void loadAssistedOptions();
  }, [loadAssistedOptions, loadClasses, loadSchedule, tab]);

  useEffect(() => {
    if (role === USER_ROLES.RECEPTIONIST && tab === 'schedule') setTab('classes');
  }, [role, tab]);

  const filteredClasses = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('vi');
    if (!keyword) return classes;
    return classes.filter((item) => [item.className, item.sportName, item.facilityName, item.coachName, item.room]
      .filter(Boolean).some((value) => value!.toLocaleLowerCase('vi').includes(keyword)));
  }, [classes, search]);

  async function runClassAction(item: AvailableClass, action: 'book' | 'cancel') {
    setBusyClassId(item.id);
    setNotice(null);
    try {
      const result = action === 'book' ? await bookingApi.bookClass(item.id) : await bookingApi.cancelBooking(item.id);
      await loadClasses();
      setNotice({ kind: 'success', message: outcomeMessages[result.outcome] });
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) });
    } finally { setBusyClassId(null); }
  }

  async function runAssisted(action: 'book' | 'cancel') {
    setLoading(true);
    setNotice(null);
    try {
      const result = action === 'book'
        ? await bookingApi.bookForMember(classId.trim(), memberId.trim(), subscriptionId)
        : await bookingApi.cancelForMember(classId.trim(), memberId.trim());
      setNotice({ kind: 'success', message: outcomeMessages[result.outcome] });
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) });
    } finally { setLoading(false); }
  }

  function submitAssisted(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runAssisted('book');
  }

  const tabs = [
    { id: 'classes' as const, label: 'Lớp đang mở', icon: CalendarCheck2, show: true },
    { id: 'schedule' as const, label: role === USER_ROLES.COACH ? 'Lịch giảng dạy' : role === USER_ROLES.CENTER_MANAGER ? 'Lịch toàn trung tâm' : 'Lịch của tôi', icon: CalendarRange, show: hasSchedule },
    { id: 'assisted' as const, label: 'Đặt lớp hộ', icon: UserRoundCog, show: canAssist },
  ].filter((item) => item.show);

  return <div className="space-y-6">
    <header className="rounded-2xl bg-gradient-to-r from-teal-700 to-emerald-600 p-6 text-white shadow-lg">
      <p className="text-xs font-bold tracking-widest text-teal-100 uppercase">Flow 2 · Track 5</p>
      <h1 className="mt-2 text-2xl font-extrabold">Đặt lớp, danh sách chờ & lịch tập</h1>
      <p className="mt-2 max-w-2xl text-sm text-teal-50">Khám phá lớp đang mở, đặt hoặc hủy chỗ và theo dõi lịch theo đúng vai trò đăng nhập.</p>
    </header>

    <nav className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
      {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => { setTab(id); setNotice(null); }} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${tab === id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}><Icon className="h-4 w-4" />{label}</button>)}
    </nav>

    {notice && <div role="status" className={`rounded-xl border px-4 py-3 text-sm font-medium ${notice.kind === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>{notice.message}</div>}

    {tab === 'classes' && <section className="space-y-4">
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-[1fr_auto_auto_auto]">
        <label className="relative"><Search className="absolute top-3 left-3 h-4 w-4 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm tên lớp, môn, cơ sở, HLV..." className="w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 text-sm outline-none focus:border-teal-500" /></label>
        <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Từ ngày" className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
        <input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="Đến ngày" className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
        <button type="button" onClick={() => void loadClasses()} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Lọc</button>
      </div>
      {loading ? <Loading /> : filteredClasses.length === 0 ? <Empty text="Không có lớp phù hợp." /> : <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">{filteredClasses.map((item) => <ClassCard key={item.id} item={item} busy={busyClassId === item.id} canBook={canBookSelf} canAssist={canAssist} onBook={(value) => void runClassAction(value, 'book')} onCancel={(value) => void runClassAction(value, 'cancel')} onAssist={(value) => { setClassId(value.id); setTab('assisted'); setNotice(null); }} />)}</div>}
    </section>}

    {tab === 'schedule' && <section className="space-y-3">
      <div className="flex justify-end"><button type="button" onClick={() => void loadSchedule()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Làm mới</button></div>
      {loading ? <Loading /> : schedule.length === 0 ? <Empty text="Chưa có lịch phù hợp với vai trò hiện tại." /> : <div className="space-y-3">{schedule.map((entry) => <article key={`${entry.classId}-${entry.startsAt}`} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-bold text-slate-900">{entry.className}</h2><p className="mt-1 text-sm text-slate-600">{formatDateTime(entry.startsAt)} – {new Date(entry.endsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</p></div><BookingStatusBadge status={entry.bookingStatus} /></article>)}</div>}
    </section>}

    {tab === 'assisted' && canAssist && <form className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs" onSubmit={submitAssisted}>
      <div><h2 className="text-lg font-bold text-slate-900">Đặt hoặc hủy lớp cho hội viên</h2><p className="mt-1 text-sm text-slate-600">Chọn hội viên và lớp đang mở. Subscription ID có thể để trống để Backend tự chọn gói hợp lệ.</p></div>
      <div className="grid gap-4 md:grid-cols-2">
        <SelectField label="Hội viên" value={memberId} onChange={setMemberId} placeholder="Chọn hội viên" options={members.map((member) => ({ value: member.id, label: `${member.fullName}${member.memberCode ? ` · ${member.memberCode}` : ''}${member.email ? ` · ${member.email}` : ''}` }))} />
        <SelectField label="Lớp học" value={classId} onChange={setClassId} placeholder="Chọn lớp đang mở" options={classes.map((item) => ({ value: item.id, label: `${item.className} · ${formatDateTime(item.scheduleTime)} · còn ${item.availableSpots} chỗ` }))} />
      </div>
      <Field label="Subscription ID (không bắt buộc)" value={subscriptionId} onChange={setSubscriptionId} required={false} placeholder="Để trống nếu tự động chọn gói" />
      <div className="flex flex-wrap gap-3"><button type="submit" disabled={loading} className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">Đặt lớp hộ</button><button type="button" disabled={loading || !memberId.trim() || !classId.trim()} onClick={() => void runAssisted('cancel')} className="rounded-xl border border-rose-300 px-5 py-2.5 text-sm font-bold text-rose-700 disabled:opacity-50">Hủy lớp hộ</button></div>
    </form>}
  </div>;
}

function Loading() {
  return <div className="flex justify-center py-16"><LoaderCircle className="h-8 w-8 animate-spin text-teal-600" /></div>;
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">{text}</div>;
}

function Field({ label, value, onChange, required = true, placeholder = 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; placeholder?: string }) {
  return <label className="block space-y-1.5 text-sm font-semibold text-slate-700">{label}<input required={required} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm font-normal" /></label>;
}

function SelectField({ label, value, onChange, placeholder, options }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; options: Array<{ value: string; label: string }> }) {
  return <label className="block space-y-1.5 text-sm font-semibold text-slate-700">{label}<select required value={value} onChange={(event) => onChange(event.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal"><option value="">{placeholder}</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>;
}

