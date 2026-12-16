import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  CalendarClock,
  CalendarRange,
  Clock3,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  UserRound,
  UserRoundCog,
  Users,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  ModalDialog,
  PageHeader,
  SectionCard,
  SkeletonCard,
  StatCard,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { ApiError } from '@/lib/apiClient';
import { FRONT_DESK_ROLES, ROLE_LABELS, USER_ROLES, normalizeRole } from '@/lib/roles';
import { bookingApi } from '../api/bookingApi';
import { BookingStatusBadge } from '../components/BookingStatusBadge';
import { ClassCard } from '../components/ClassCard';
import {
  BookingOutcome,
  BookingStatus,
  type AvailableClass,
  type ScheduleEntry,
  type UserDirectoryEntry,
} from '../types/booking';

type Tab = 'classes' | 'schedule' | 'assisted';
type Notice = { kind: 'success' | 'error'; message: string; scrollIntoView?: boolean } | null;

const outcomeMessages: Record<BookingOutcome, string> = {
  [BookingOutcome.Confirmed]: 'Đặt lớp thành công.',
  [BookingOutcome.Waitlisted]: 'Lớp đã đủ chỗ. Bạn đã được thêm vào danh sách chờ.',
  [BookingOutcome.AlreadyBooked]: 'Bạn đã đặt lớp này trước đó.',
  [BookingOutcome.AlreadyWaitlisted]: 'Bạn đã có trong danh sách chờ của lớp này.',
  [BookingOutcome.ClassNotFound]: 'Không tìm thấy lớp học.',
  [BookingOutcome.ClassUnavailable]: 'Lớp không còn khả dụng để đặt hoặc hủy.',
  [BookingOutcome.BookingNotFound]: 'Không tìm thấy lượt đặt lớp cần hủy.',
  [BookingOutcome.Cancelled]: 'Đã hủy đặt lớp thành công.',
};

const errorMessage = (error: unknown) => {
  if (error instanceof ApiError) {
    const outcome = (error.problem as (typeof error.problem & { outcome?: BookingOutcome }) | undefined)?.outcome;
    if (outcome !== undefined) return outcomeMessages[outcome];
    return error.message;
  }
  return 'Đã xảy ra lỗi không xác định.';
};

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));

export function EnrollmentModulePage() {
  const { role } = useAuth();
  const isMember = role === USER_ROLES.MEMBER;
  const isCoach = role === USER_ROLES.COACH;
  const isReceptionist = role === USER_ROLES.RECEPTIONIST;
  const [tab, setTab] = useState<Tab>(
    role === USER_ROLES.MEMBER || role === USER_ROLES.RECEPTIONIST ? 'classes' : 'schedule',
  );
  const [scheduleScope, setScheduleScope] = useState<'upcoming' | 'all'>('upcoming');
  const [classes, setClasses] = useState<AvailableClass[]>([]);
  const [members, setMembers] = useState<UserDirectoryEntry[]>([]);
  const [schedule, setSchedule] = useState<ScheduleEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyClassId, setBusyClassId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [search, setSearch] = useState('');
  const [sportFilter, setSportFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'open' | 'full'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [memberId, setMemberId] = useState('');
  const [classId, setClassId] = useState('');
  const [subscriptionId, setSubscriptionId] = useState('');
  const [selectedSpotlightId, setSelectedSpotlightId] = useState<string | null>(null);
  const [pendingCancelEntry, setPendingCancelEntry] = useState<ScheduleEntry | null>(null);
  const noticeRef = useRef<HTMLDivElement | null>(null);
  const hasLoadedClassesRef = useRef(false);

  const canBookSelf = role === USER_ROLES.MEMBER;
  const canAssist = role ? FRONT_DESK_ROLES.includes(role) : false;
  const hasSchedule = role !== USER_ROLES.RECEPTIONIST;

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const available = await bookingApi.getAvailableClasses({
        from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
        to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
      });
      setClasses(available);
      hasLoadedClassesRef.current = true;
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  const loadClassesSilent = useCallback(async () => {
    try {
      const available = await bookingApi.getAvailableClasses();
      setClasses(available);
      hasLoadedClassesRef.current = true;
    } catch {
      // Silent background load to keep KPI cards accurate when landing on schedule tab
    }
  }, []);

  const loadSchedule = useCallback(
    async (silent = false) => {
      if (!hasSchedule) return;
      if (!silent) {
        setLoading(true);
        setNotice(null);
      }
      try {
        if (role === USER_ROLES.MEMBER) setSchedule(await bookingApi.getMemberSchedule());
        else if (role === USER_ROLES.COACH) setSchedule(await bookingApi.getCoachSchedule());
        else if (role === USER_ROLES.CENTER_MANAGER) setSchedule(await bookingApi.getManagerSchedule());
        else setSchedule([]);
      } catch (error) {
        if (!silent) {
          setNotice({ kind: 'error', message: errorMessage(error) });
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [hasSchedule, role],
  );

  const loadAssistedOptions = useCallback(async (preserveNotice = false) => {
    setLoading(true);
    if (!preserveNotice) {
      setNotice(null);
    }
    try {
      const [availableClasses, users] = await Promise.all([
        bookingApi.getAvailableClasses(),
        bookingApi.getUsers(),
      ]);
      setClasses(availableClasses);
      hasLoadedClassesRef.current = true;
      setMembers(users.filter((user) => user.isActive && normalizeRole(user.role) === USER_ROLES.MEMBER));
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'classes') {
      void loadClasses();
      if (isMember) {
        void loadSchedule(true);
      }
    }
    if (tab === 'schedule') {
      void loadSchedule();
      if (!hasLoadedClassesRef.current) {
        void loadClassesSilent();
      }
    }
    if (tab === 'assisted') void loadAssistedOptions();
  }, [isMember, loadAssistedOptions, loadClasses, loadClassesSilent, loadSchedule, tab]);

  useEffect(() => {
    if (notice?.scrollIntoView) {
      noticeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [notice]);

  useEffect(() => {
    if (role === USER_ROLES.RECEPTIONIST && tab === 'schedule') setTab('classes');
  }, [role, tab]);

  const sportNames = useMemo(() => {
    const unique = new Set<string>();
    for (const c of classes) {
      if (c.sportName) unique.add(c.sportName);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [classes]);

  const filteredClasses = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('vi');
    return classes.filter((item) => {
      if (sportFilter && item.sportName !== sportFilter) return false;
      if (availabilityFilter === 'open' && item.availableSpots <= 0) return false;
      if (availabilityFilter === 'full' && item.availableSpots > 0) return false;
      if (!keyword) return true;
      return [item.className, item.sportName, item.facilityName, item.coachName, item.room]
        .filter(Boolean)
        .some((value) => value!.toLocaleLowerCase('vi').includes(keyword));
    });
  }, [availabilityFilter, classes, search, sportFilter]);

  const totalOpenSpots = useMemo(
    () => classes.reduce((sum, item) => sum + Math.max(0, item.availableSpots), 0),
    [classes],
  );
  const fullClassesCount = useMemo(
    () => classes.filter((item) => item.availableSpots <= 0).length,
    [classes],
  );

  const classesById = useMemo(() => {
    const map = new Map<string, AvailableClass>();
    for (const item of classes) {
      map.set(item.id, item);
    }
    return map;
  }, [classes]);

  const spotlightClass = useMemo(
    () =>
      (selectedSpotlightId
        ? filteredClasses.find((item) => item.id === selectedSpotlightId)
        : null) ??
      filteredClasses.find((item) => item.availableSpots > 0) ??
      filteredClasses[0] ??
      null,
    [filteredClasses, selectedSpotlightId],
  );

  const selectedAssistMember = useMemo(
    () => members.find((m) => m.id === memberId) ?? null,
    [memberId, members],
  );

  const selectedAssistClass = useMemo(
    () => classes.find((c) => c.id === classId) ?? null,
    [classId, classes],
  );

  async function runClassAction(item: AvailableClass, action: 'book' | 'cancel') {
    setBusyClassId(item.id);
    setNotice(null);
    try {
      const result =
        action === 'book' ? await bookingApi.bookClass(item.id) : await bookingApi.cancelBooking(item.id);
      await loadClasses();
      if (isMember) {
        void loadSchedule(true);
      }
      setNotice({ kind: 'success', message: outcomeMessages[result.outcome], scrollIntoView: true });
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error), scrollIntoView: true });
    } finally {
      setBusyClassId(null);
    }
  }

  async function runAssisted(action: 'book' | 'cancel') {
    const trimmedSubId = subscriptionId.trim();
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (action === 'book' && trimmedSubId.length > 0 && !uuidPattern.test(trimmedSubId)) {
      setNotice({
        kind: 'error',
        message:
          'Mã Subscription ID chưa đúng định dạng hợp lệ. Bạn có thể để trống ô này để hệ thống tự chọn gói phù hợp.',
        scrollIntoView: true,
      });
      return;
    }

    setLoading(true);
    setNotice(null);
    try {
      const result =
        action === 'book'
          ? await bookingApi.bookForMember(classId.trim(), memberId.trim(), trimmedSubId)
          : await bookingApi.cancelForMember(classId.trim(), memberId.trim());
      const memberLabel = selectedAssistMember?.fullName ?? 'hội viên';
      const classLabel = selectedAssistClass?.className ?? 'lớp học';
      const outcomeText =
        outcomeMessages[result.outcome] ??
        (action === 'book' ? 'Đã đặt lớp thành công.' : 'Đã hủy đặt chỗ thành công.');
      await loadAssistedOptions(true);
      setNotice({
        kind: 'success',
        message: `${outcomeText} (${memberLabel} — ${classLabel})`,
        scrollIntoView: true,
      });
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error), scrollIntoView: true });
    } finally {
      setLoading(false);
    }
  }

  function submitAssisted(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runAssisted('book');
  }

  const scheduleTabLabel =
    role === USER_ROLES.COACH
      ? 'Lịch giảng dạy'
      : role === USER_ROLES.CENTER_MANAGER
        ? 'Lịch toàn trung tâm'
        : 'Lịch của tôi';

  const visibleSchedule = useMemo(() => {
    if (scheduleScope === 'all') return schedule;
    const now = Date.now();
    return schedule.filter((entry) => new Date(entry.endsAt).getTime() >= now);
  }, [schedule, scheduleScope]);

  const tabs = [
    { id: 'classes' as const, label: 'Lớp đang mở', icon: CalendarCheck2, show: !isCoach },
    { id: 'schedule' as const, label: scheduleTabLabel, icon: CalendarRange, show: hasSchedule },
    { id: 'assisted' as const, label: 'Đặt lớp hộ', icon: UserRoundCog, show: canAssist },
  ].filter((item) => item.show);

  return (
    <div className="space-y-6">
      {isMember ? (
        /* Gymaxx Editorial Athletic Header for Member Portal */
        <section className="overflow-hidden rounded-[var(--scms-radius-card)] border border-[#0A0806] bg-[#0A0806] text-white">
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-12 lg:items-end">
            <div className="space-y-2.5 lg:col-span-8">
              <span className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#D6FF68] px-2.5 py-1 text-[11px] font-extrabold tracking-widest text-[#0A0806] uppercase">
                SmartGym Classes · Đặt lớp nhóm
              </span>
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-white uppercase sm:text-5xl">
                Lịch lớp nhóm & Đặt chỗ tức thì
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-neutral-300">
                Chọn buổi tập phù hợp với mục tiêu của bạn, giữ chỗ ngay hoặc vào danh sách chờ tự động và quản lý toàn bộ lịch tập cá nhân.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 border-t border-neutral-800 pt-4 lg:col-span-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase">Lớp mở</p>
                <p className="font-display mt-1 text-3xl font-extrabold tabular-nums text-[#D6FF68]">
                  {classes.length}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase">Chỗ trống</p>
                <p className="font-display mt-1 text-3xl font-extrabold tabular-nums text-white">
                  {totalOpenSpots}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase">Đã đặt</p>
                <p className="font-display mt-1 text-3xl font-extrabold tabular-nums text-white">
                  {schedule.length}
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          <PageHeader
            eyebrow={
              isCoach
                ? 'Lịch giảng dạy'
                : isReceptionist
                  ? 'Quầy lễ tân · Đặt lớp hộ'
                  : 'Đặt lớp & Lịch tập'
            }
            title={
              isCoach
                ? 'Lịch giảng dạy của tôi'
                : isReceptionist
                  ? 'Hỗ trợ đặt lớp cho hội viên'
                  : 'Đặt lớp, Danh sách chờ & Lịch tập'
            }
            description={
              isCoach
                ? 'Theo dõi các buổi lớp được phân công giảng dạy theo lịch sắp tới hoặc toàn bộ lịch sử.'
                : isReceptionist
                  ? 'Tra cứu các lớp nhóm đang mở, kiểm tra số chỗ trống và hỗ trợ đặt hoặc hủy lớp tại quầy cho hội viên.'
                  : 'Khám phá các lớp nhóm đang mở, hỗ trợ đặt chỗ hộ hội viên và theo dõi lịch tập theo vai trò.'
            }
            badge={
              <StatusBadge
                label={role ? ROLE_LABELS[role] : 'Thành viên'}
                tone={canAssist ? 'lime' : 'sky'}
              />
            }
          />

          {/* KPI Summary Row */}
          {!isCoach ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                label="Lớp đang mở đăng ký"
                value={classes.length}
                hint="Đã phê duyệt và sắp diễn ra"
                icon={CalendarCheck2}
                accent="lime"
              />
              <StatCard
                label="Tổng chỗ còn trống"
                value={totalOpenSpots}
                hint="Sẵn sàng xác nhận ngay lập tức"
                icon={Users}
                accent="sky"
              />
              <StatCard
                label={hasSchedule ? scheduleTabLabel : 'Lớp đã đầy chỗ (Chờ)'}
                value={hasSchedule ? schedule.length : fullClassesCount}
                hint={
                  hasSchedule
                    ? 'Buổi tập trong lịch hiện tại'
                    : 'Hội viên đăng ký sẽ vào danh sách chờ'
                }
                icon={CalendarClock}
                accent="orange"
              />
            </div>
          ) : null}
        </>
      )}

      {/* Segmented Tab Bar */}
      {tabs.length > 1 ? (
        <nav
          aria-label="Phân hệ đặt lớp"
          className="inline-flex w-full flex-wrap gap-1 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-1 sm:w-auto"
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-2 rounded-[var(--scms-radius-btn)] px-3.5 py-2 text-xs transition-all ${
                tab === id
                  ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                  : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface)] hover:text-[var(--scms-text)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      ) : null}

      {notice ? (
        <div ref={noticeRef} className="scroll-mt-24">
          <AlertBanner
            variant={notice.kind === 'success' ? 'success' : 'error'}
            message={notice.message}
          />
        </div>
      ) : null}

      {/* TAB 1: Available Classes */}
      {tab === 'classes' ? (
        isMember ? (
          /* Member Portal: Gymaxx /class-detail/ Editorial Athletic 8/4 Layout */
          <section className="grid items-start gap-6 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-8">
              <div className="scms-card grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr]">
                <div className="relative md:col-span-2 xl:col-span-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--scms-text-muted)]" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Tìm tên lớp, môn, cơ sở, HLV..."
                    aria-label="Tìm kiếm lớp học"
                    className="scms-input pl-10"
                  />
                </div>

                <select
                  value={sportFilter}
                  onChange={(event) => setSportFilter(event.target.value)}
                  aria-label="Lọc theo bộ môn"
                  className="scms-select"
                >
                  <option value="">Tất cả bộ môn</option>
                  {sportNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>

                <select
                  value={availabilityFilter}
                  onChange={(event) =>
                    setAvailabilityFilter(event.target.value as 'all' | 'open' | 'full')
                  }
                  aria-label="Lọc theo tình trạng chỗ"
                  className="scms-select"
                >
                  <option value="all">Tất cả chỗ</option>
                  <option value="open">Còn chỗ trống</option>
                  <option value="full">Đầy chỗ (chờ)</option>
                </select>

                <input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  aria-label="Từ ngày"
                  className="scms-input"
                />

                <input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  aria-label="Đến ngày"
                  className="scms-input"
                />

                <Button
                  variant="primary"
                  size="md"
                  onClick={() => void loadClasses()}
                  disabled={loading}
                  leftIcon={<RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />}
                  className="uppercase"
                >
                  Lọc lớp
                </Button>
              </div>

              {loading ? (
                <div className="grid gap-5 md:grid-cols-2">
                  <SkeletonCard lines={4} />
                  <SkeletonCard lines={4} />
                </div>
              ) : filteredClasses.length === 0 ? (
                <EmptyState
                  icon={CalendarCheck2}
                  title="Không có lớp học phù hợp"
                  description="Thử thay đổi bộ môn, từ khóa tìm kiếm hoặc khoảng ngày để xem thêm lớp đang mở."
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSearch('');
                        setSportFilter('');
                        setAvailabilityFilter('all');
                        setFrom('');
                        setTo('');
                      }}
                    >
                      Xóa bộ lọc
                    </Button>
                  }
                />
              ) : (
                <div className="grid gap-5 md:grid-cols-2">
                  {filteredClasses.map((item) => (
                    <ClassCard
                      key={item.id}
                      item={item}
                      busy={busyClassId === item.id}
                      canBook={canBookSelf}
                      canAssist={false}
                      memberEditorial
                      selected={spotlightClass?.id === item.id}
                      onSelect={(value) => setSelectedSpotlightId(value.id)}
                      onBook={(value) => void runClassAction(value, 'book')}
                      onCancel={(value) => void runClassAction(value, 'cancel')}
                      onAssist={() => {}}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Stark #0A0806 Right-hand Editorial Booking Summary Panel */}
            <aside className="space-y-4 lg:sticky lg:top-[84px] lg:col-span-4">
              <div className="rounded-[var(--scms-radius-card)] border border-[#0A0806] bg-[#0A0806] p-6 text-white">
                <div className="flex items-center justify-between gap-2 border-b border-neutral-800 pb-4">
                  <div>
                    <p className="text-[11px] font-bold tracking-widest text-[#D6FF68] uppercase">
                      Đặt nhanh
                    </p>
                    <h2 className="font-display mt-0.5 text-2xl font-extrabold tracking-tight text-white uppercase">
                      Tóm tắt lớp sắp tới
                    </h2>
                  </div>
                  <Sparkles className="h-5 w-5 text-[#D6FF68]" />
                </div>

                {spotlightClass ? (
                  <div className="mt-5 space-y-4">
                    <div className="space-y-1.5">
                      <span className="inline-flex rounded-[2px] bg-[#D6FF68] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-[#0A0806] uppercase">
                        {spotlightClass.sportName ?? 'Lớp nhóm'}
                      </span>
                      <h3 className="font-display text-2xl font-extrabold tracking-tight text-white uppercase">
                        {spotlightClass.className}
                      </h3>
                    </div>

                    <div className="space-y-2 border-y border-neutral-800 py-3.5 text-xs text-neutral-300">
                      <p className="flex items-center gap-2 font-mono text-[#D6FF68]">
                        <Clock3 className="h-3.5 w-3.5 shrink-0" />
                        {formatDateTime(spotlightClass.scheduleTime)}
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                        {spotlightClass.facilityName ?? 'Chưa xác định cơ sở'}
                        {spotlightClass.room ? ` · ${spotlightClass.room}` : ''}
                      </p>
                      {spotlightClass.coachName ? (
                        <p className="flex items-center gap-2">
                          <UserRound className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                          HLV: {spotlightClass.coachName}
                        </p>
                      ) : null}
                      <p className="flex items-center justify-between pt-1 text-neutral-400">
                        <span>Sĩ số hiện tại</span>
                        <strong className="font-mono text-white tabular-nums">
                          {spotlightClass.currentEnrolled}/{spotlightClass.capacity} (còn{' '}
                          {spotlightClass.availableSpots} chỗ)
                        </strong>
                      </p>
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      Bấm vào bất kỳ thẻ lớp nào bên trái để xem tóm tắt và đặt nhanh tại đây.
                    </p>

                    <button
                      type="button"
                      disabled={busyClassId === spotlightClass.id}
                      onClick={() => void runClassAction(spotlightClass, 'book')}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-[var(--scms-radius-btn)] bg-[#D6FF68] px-4 text-xs font-extrabold tracking-wider text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] disabled:opacity-55"
                    >
                      {spotlightClass.availableSpots <= 0 ? 'Vào danh sách chờ' : 'Đặt lớp ngay'}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <p className="mt-4 text-xs leading-relaxed text-neutral-400">
                    Chưa có lớp học mở phù hợp với bộ lọc hiện tại.
                  </p>
                )}

                <div className="mt-6 border-t border-neutral-800 pt-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold tracking-wider text-neutral-300 uppercase">
                      Lịch của bạn ({schedule.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab('schedule')}
                      className="text-xs font-bold text-[#D6FF68] hover:underline"
                    >
                      Xem tất cả
                    </button>
                  </div>
                  {schedule.length === 0 ? (
                    <p className="mt-2 text-xs text-neutral-400">
                      Bạn chưa có lịch tập nào sắp tới. Chọn lớp bên trái để giữ chỗ!
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {schedule.slice(0, 3).map((entry) => (
                        <li
                          key={`${entry.classId}-${entry.startsAt}`}
                          className="rounded-[var(--scms-radius-btn)] border border-neutral-800 bg-neutral-950/60 p-3"
                        >
                          <p className="truncate text-xs font-bold text-white">{entry.className}</p>
                          <p className="mt-1 font-mono text-[11px] text-[#D6FF68]">
                            {formatDateTime(entry.startsAt)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </aside>
          </section>
        ) : (
          /* Staff Portal: Crisp TailAdmin Light/Dark Directory */
          <section className="space-y-5">
            <div className="scms-card grid gap-3 p-4 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto_auto_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--scms-text-muted)]" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Tìm tên lớp, môn, cơ sở, HLV..."
                  aria-label="Tìm kiếm lớp học"
                  className="scms-input pl-10"
                />
              </div>

              <select
                value={sportFilter}
                onChange={(event) => setSportFilter(event.target.value)}
                aria-label="Lọc theo bộ môn"
                className="scms-select"
              >
                <option value="">Tất cả bộ môn</option>
                {sportNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={availabilityFilter}
                onChange={(event) =>
                  setAvailabilityFilter(event.target.value as 'all' | 'open' | 'full')
                }
                aria-label="Lọc theo tình trạng chỗ"
                className="scms-select"
              >
                <option value="all">Tất cả chỗ</option>
                <option value="open">Còn chỗ trống</option>
                <option value="full">Đầy chỗ (chờ)</option>
              </select>

              <input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                aria-label="Từ ngày"
                className="scms-input"
              />

              <input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                aria-label="Đến ngày"
                className="scms-input"
              />

              <Button
                variant="primary"
                size="md"
                onClick={() => void loadClasses()}
                disabled={loading}
                leftIcon={<RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />}
              >
                Lọc
              </Button>
            </div>

            {loading ? (
              <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
                <SkeletonCard lines={4} />
                <SkeletonCard lines={4} />
                <SkeletonCard lines={4} />
              </div>
            ) : filteredClasses.length === 0 ? (
              <EmptyState
                icon={CalendarCheck2}
                title="Không có lớp học phù hợp"
                description="Thử thay đổi bộ môn, từ khóa tìm kiếm hoặc khoảng ngày để xem thêm lớp đang mở."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch('');
                      setSportFilter('');
                      setAvailabilityFilter('all');
                      setFrom('');
                      setTo('');
                    }}
                  >
                    Xóa bộ lọc
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
                {filteredClasses.map((item) => (
                  <ClassCard
                    key={item.id}
                    item={item}
                    busy={busyClassId === item.id}
                    canBook={canBookSelf}
                    canAssist={canAssist}
                    onBook={(value) => void runClassAction(value, 'book')}
                    onCancel={(value) => void runClassAction(value, 'cancel')}
                    onAssist={(value) => {
                      setClassId(value.id);
                      setTab('assisted');
                      setNotice(null);
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        )
      ) : null}

      {/* TAB 2: Schedule */}
      {tab === 'schedule' ? (
        <SectionCard
          title={scheduleTabLabel}
          subtitle={
            isCoach
              ? 'Danh sách các buổi lớp bạn được phân công đứng lớp.'
              : 'Các buổi lớp đã xác nhận hoặc nằm trong lịch phụ trách của bạn.'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setScheduleScope('upcoming')}
                  className={`rounded-[var(--scms-radius-btn)] px-2.5 py-1 transition-colors ${
                    scheduleScope === 'upcoming'
                      ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)]'
                      : 'font-medium text-[var(--scms-text-secondary)] hover:text-[var(--scms-text)]'
                  }`}
                >
                  Sắp diễn ra
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleScope('all')}
                  className={`rounded-[var(--scms-radius-btn)] px-2.5 py-1 transition-colors ${
                    scheduleScope === 'all'
                      ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)]'
                      : 'font-medium text-[var(--scms-text-secondary)] hover:text-[var(--scms-text)]'
                  }`}
                >
                  Tất cả ({schedule.length})
                </button>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadSchedule()}
                disabled={loading}
                leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
              >
                Làm mới
              </Button>
            </div>
          }
        >
          {loading ? (
            <div className="space-y-3">
              <SkeletonCard lines={2} />
              <SkeletonCard lines={2} />
            </div>
          ) : visibleSchedule.length === 0 ? (
            <EmptyState
              icon={CalendarRange}
              title={
                scheduleScope === 'upcoming' && schedule.length > 0
                  ? 'Không có buổi lớp nào sắp diễn ra'
                  : 'Chưa có lịch phù hợp với vai trò hiện tại'
              }
              description={
                scheduleScope === 'upcoming' && schedule.length > 0
                  ? 'Bạn có thể chuyển sang mục "Tất cả" để xem lại lịch sử các buổi đã qua.'
                  : isCoach
                    ? 'Khi quản lý duyệt đề xuất hoặc phân công lớp mới, lịch dạy sẽ hiển thị tại đây.'
                    : 'Hãy chuyển sang mục Lớp đang mở để đăng ký buổi tập mới.'
              }
            />
          ) : (
            <div className="space-y-3">
              {visibleSchedule.map((entry) => {
                const matchedClass = classesById.get(entry.classId);
                const roomLabel = entry.roomName ?? matchedClass?.room ?? null;
                const facilityLabel = matchedClass?.facilityName ?? null;
                const coachLabel = matchedClass?.coachName ?? null;
                const sportLabel = matchedClass?.sportName ?? null;
                const isUpcoming = new Date(entry.startsAt).getTime() > Date.now();
                const canCancelEntry =
                  isMember &&
                  isUpcoming &&
                  (entry.bookingStatus === BookingStatus.Confirmed ||
                    entry.bookingStatus === BookingStatus.Waiting);

                return (
                  <article
                    key={`${entry.classId}-${entry.startsAt}`}
                    className="flex flex-col gap-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4 transition-colors hover:border-[var(--scms-accent-border)] hover:bg-[var(--scms-surface-hover)] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {sportLabel ? (
                          <StatusBadge label={sportLabel} tone="lime" dot={false} />
                        ) : null}
                        <h3
                          className={
                            isMember
                              ? 'font-display text-xl font-extrabold tracking-tight text-[var(--scms-text)] uppercase'
                              : 'text-sm font-bold text-[var(--scms-text)]'
                          }
                        >
                          {entry.className}
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-[var(--scms-text-secondary)]">
                        <span className="inline-flex items-center gap-1.5 rounded-[var(--scms-radius-btn)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2.5 py-1 font-mono font-semibold text-[var(--scms-accent-text)]">
                          <Clock3 className="h-3.5 w-3.5" />
                          {formatDateTime(entry.startsAt)} –{' '}
                          {new Date(entry.endsAt).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {roomLabel || facilityLabel ? (
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <MapPin className="h-3.5 w-3.5 text-[var(--scms-text-muted)]" />
                            {[facilityLabel, roomLabel].filter(Boolean).join(' · ')}
                          </span>
                        ) : null}
                        {coachLabel ? (
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <UserRound className="h-3.5 w-3.5 text-[var(--scms-text-muted)]" />
                            HLV: {coachLabel}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <BookingStatusBadge status={entry.bookingStatus} />
                      {canCancelEntry ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={busyClassId === entry.classId}
                          onClick={() => setPendingCancelEntry(entry)}
                        >
                          Hủy đặt chỗ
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

      {/* TAB 3: Assisted Booking (Receptionist / Center Manager — S54–S55) */}
      {tab === 'assisted' && canAssist ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <SectionCard
            className="lg:col-span-8"
            title="Đặt hoặc hủy lớp cho hội viên"
            subtitle="Chọn hội viên và lớp đang mở. Mã đăng ký gói tập có thể để trống để hệ thống tự chọn gói hợp lệ."
          >
            <form className="space-y-5" onSubmit={submitAssisted}>
              <div className="grid gap-4 md:grid-cols-2">
                <SelectField
                  id="assist-member"
                  label="Hội viên"
                  value={memberId}
                  onChange={setMemberId}
                  placeholder="Chọn hội viên"
                  options={members.map((member) => ({
                    value: member.id,
                    label: `${member.fullName}${member.memberCode ? ` · ${member.memberCode}` : ''}${member.email ? ` · ${member.email}` : ''}`,
                  }))}
                />
                <SelectField
                  id="assist-class"
                  label="Lớp học"
                  value={classId}
                  onChange={setClassId}
                  placeholder="Chọn lớp đang mở"
                  options={classes.map((item) => ({
                    value: item.id,
                    label: `${item.className} · ${formatDateTime(item.scheduleTime)} · còn ${item.availableSpots} chỗ`,
                  }))}
                />
              </div>

              <Field
                id="assist-subscription"
                label="Mã đăng ký gói tập (không bắt buộc)"
                value={subscriptionId}
                onChange={setSubscriptionId}
                required={false}
                placeholder="Để trống nếu tự động chọn gói"
              />

              <div className="flex flex-wrap items-center gap-3 border-t border-[var(--scms-border)] pt-4">
                <Button variant="primary" size="md" type="submit" loading={loading}>
                  Đặt lớp hộ
                </Button>
                <Button
                  variant="danger"
                  size="md"
                  disabled={loading || !memberId.trim() || !classId.trim()}
                  onClick={() => void runAssisted('cancel')}
                >
                  Hủy lớp hộ
                </Button>
              </div>
            </form>
          </SectionCard>

          <SectionCard
            className="lg:col-span-4"
            title="Xác nhận thông tin đặt hộ"
            subtitle="Đối chiếu nhanh hội viên và buổi lớp trước khi thao tác."
          >
            <div className="space-y-3 text-xs">
              <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3.5">
                <p className="font-semibold tracking-wider text-[var(--scms-text-muted)] uppercase">
                  Hội viên được chọn
                </p>
                {selectedAssistMember ? (
                  <div className="mt-1.5 space-y-0.5">
                    <p className="text-sm font-bold text-[var(--scms-text)]">
                      {selectedAssistMember.fullName}
                    </p>
                    <p className="font-mono text-[var(--scms-accent-text)]">
                      {selectedAssistMember.memberCode ?? selectedAssistMember.email ?? '—'}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 text-[var(--scms-text-muted)]">Chưa chọn hội viên.</p>
                )}
              </div>

              <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3.5">
                <p className="font-semibold tracking-wider text-[var(--scms-text-muted)] uppercase">
                  Lớp học được chọn
                </p>
                {selectedAssistClass ? (
                  <div className="mt-1.5 space-y-1">
                    <p className="text-sm font-bold text-[var(--scms-text)]">
                      {selectedAssistClass.className}
                    </p>
                    <p className="font-mono text-[var(--scms-accent-text)]">
                      {formatDateTime(selectedAssistClass.scheduleTime)}
                    </p>
                    <p className="tabular-nums text-[var(--scms-text-secondary)]">
                      Sĩ số: <strong>{selectedAssistClass.currentEnrolled}/{selectedAssistClass.capacity}</strong> · còn{' '}
                      <strong>{selectedAssistClass.availableSpots}</strong> chỗ
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 text-[var(--scms-text-muted)]">Chưa chọn lớp học.</p>
                )}
              </div>
            </div>
          </SectionCard>
        </div>
      ) : null}
      <ModalDialog
        open={pendingCancelEntry !== null}
        onClose={() => {
          if (!busyClassId) setPendingCancelEntry(null);
        }}
        title="Xác nhận hủy đặt chỗ"
        subtitle="Chỗ trống sau khi hủy sẽ được mở lại hoặc tự động nhường cho hội viên trong danh sách chờ."
        maxWidth="md"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={busyClassId !== null}
              onClick={() => setPendingCancelEntry(null)}
            >
              Giữ chỗ
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={busyClassId !== null && busyClassId === pendingCancelEntry?.classId}
              onClick={() => {
                if (!pendingCancelEntry) return;
                const target = pendingCancelEntry;
                void (async () => {
                  setBusyClassId(target.classId);
                  setNotice(null);
                  try {
                    const result = await bookingApi.cancelBooking(target.classId);
                    setPendingCancelEntry(null);
                    await Promise.all([loadSchedule(), loadClassesSilent()]);
                    setNotice({
                      kind: 'success',
                      message: outcomeMessages[result.outcome],
                      scrollIntoView: true,
                    });
                  } catch (error) {
                    setPendingCancelEntry(null);
                    setNotice({
                      kind: 'error',
                      message: errorMessage(error),
                      scrollIntoView: true,
                    });
                  } finally {
                    setBusyClassId(null);
                  }
                })();
              }}
            >
              Xác nhận hủy đặt chỗ
            </Button>
          </>
        }
      >
        {pendingCancelEntry ? (
          <div className="space-y-2 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4 text-sm text-[var(--scms-text-secondary)]">
            <p className="font-bold text-[var(--scms-text)]">{pendingCancelEntry.className}</p>
            <p className="flex items-center gap-2 text-xs">
              <Clock3 className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
              {formatDateTime(pendingCancelEntry.startsAt)} –{' '}
              {new Date(pendingCancelEntry.endsAt).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
            {pendingCancelEntry.roomName ? (
              <p className="flex items-center gap-2 text-xs">
                <MapPin className="h-3.5 w-3.5 text-[var(--scms-text-muted)]" />
                {pendingCancelEntry.roomName}
              </p>
            ) : null}
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  required = true,
  placeholder = 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="scms-label">
        {label}
      </label>
      <input
        id={id}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="scms-input font-mono"
      />
    </div>
  );
}

function SelectField({
  id,
  label,
  value,
  onChange,
  placeholder,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="scms-label">
        {label} <span className="text-[var(--scms-danger)]">*</span>
      </label>
      <select
        id={id}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="scms-select"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
