import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  Clock3,
  CreditCard,
  Dumbbell,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useAuth } from '@/features/auth';
import { bookingApi, type ScheduleEntry } from '@/features/enrollment';
import {
  membershipApi,
  type SubscriptionItem,
  type UserProfile,
} from '@/features/memberships';

type LoadState = 'idle' | 'loading' | 'ready';

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(value));
}

function isActiveSubscription(item: SubscriptionItem) {
  const now = Date.now();
  const endDate = Date.parse(item.endDate);
  return item.isActive && !Number.isNaN(endDate) && endDate >= now;
}

export function MemberPortalPage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [schedule, setSchedule] = useState<ScheduleEntry[]>([]);
  const [state, setState] = useState<LoadState>('idle');
  const [warning, setWarning] = useState<string | null>(null);

  const loadPortal = useCallback(async () => {
    setState('loading');
    setWarning(null);

    const [profileResult, subscriptionsResult, scheduleResult] = await Promise.allSettled([
      membershipApi.getMyProfile(),
      membershipApi.getMySubscriptions(),
      bookingApi.getMemberSchedule(),
    ]);

    if (profileResult.status === 'fulfilled') setProfile(profileResult.value);
    if (subscriptionsResult.status === 'fulfilled') setSubscriptions(subscriptionsResult.value);
    if (scheduleResult.status === 'fulfilled') setSchedule(scheduleResult.value);

    const failedCount = [profileResult, subscriptionsResult, scheduleResult].filter(
      (result) => result.status === 'rejected',
    ).length;
    if (failedCount > 0) {
      setWarning(
        failedCount === 3
          ? 'Chưa tải được dữ liệu hội viên. Hãy kiểm tra Backend và thử lại.'
          : 'Một phần dữ liệu chưa tải được. Các nội dung còn lại vẫn được hiển thị.',
      );
    }
    setState('ready');
  }, []);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  const activeSubscriptions = useMemo(
    () => subscriptions.filter(isActiveSubscription),
    [subscriptions],
  );
  const upcomingSchedule = useMemo(
    () =>
      schedule
        .filter((item) => Date.parse(item.endsAt) >= Date.now())
        .sort((left, right) => Date.parse(left.startsAt) - Date.parse(right.startsAt)),
    [schedule],
  );
  const nextClass = upcomingSchedule[0] ?? null;
  const primarySubscription = activeSubscriptions[0] ?? null;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 p-6 text-white shadow-xl sm:p-8">
        <img
          src="/images/hero-bg.jpg"
          alt="Không gian tập luyện SmartGym"
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/90 to-emerald-950/60" />
        <div className="relative z-10 grid gap-7 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3 py-1 text-xs font-bold text-emerald-300">
              <Dumbbell className="h-3.5 w-3.5" />
              Cổng thông tin Hội viên
            </span>
            <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
              Chào {profile?.fullName ?? user?.fullName ?? 'Hội viên'}!
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
              Theo dõi gói tập, khám phá lớp đang mở và quản lý lịch tập của bạn trong một không gian thống nhất.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/bookings"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-300"
              >
                Đặt lớp ngay <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/memberships"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/15"
              >
                Xem gói tập
              </Link>
            </div>
          </div>

          <div className="min-w-56 rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-md">
            <p className="text-xs font-bold tracking-wider text-emerald-300 uppercase">Lớp tiếp theo</p>
            {nextClass ? (
              <>
                <p className="mt-2 text-lg font-extrabold">{nextClass.className}</p>
                <p className="mt-1 text-sm text-slate-300">{formatDateTime(nextClass.startsAt)}</p>
              </>
            ) : (
              <>
                <p className="mt-2 text-lg font-extrabold">Chưa có lịch</p>
                <p className="mt-1 text-sm text-slate-300">Hãy chọn một lớp phù hợp để bắt đầu.</p>
              </>
            )}
          </div>
        </div>
      </section>

      {warning ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{warning}</span>
          <button
            type="button"
            onClick={() => void loadPortal()}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Thử lại
          </button>
        </div>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={CreditCard}
          label="Gói còn hiệu lực"
          value={state === 'loading' ? '…' : `${activeSubscriptions.length} gói`}
          hint={primarySubscription?.packageName ?? 'Khám phá gói tập phù hợp'}
          to="/memberships"
        />
        <SummaryCard
          icon={CalendarCheck2}
          label="Lớp sắp tới"
          value={state === 'loading' ? '…' : `${upcomingSchedule.length} buổi`}
          hint={nextClass ? formatDateTime(nextClass.startsAt) : 'Chưa có lớp được đặt'}
          to="/bookings"
        />
        <SummaryCard
          icon={UserRound}
          label="Mã hội viên"
          value={profile?.memberCode ?? user?.memberCode ?? 'Chưa cấp'}
          hint="Thông tin hồ sơ cá nhân"
          to="/memberships"
        />
        <SummaryCard
          icon={ShieldCheck}
          label="Trạng thái tài khoản"
          value={profile ? (profile.isActive ? 'Đang hoạt động' : 'Tạm khóa') : 'Đang đồng bộ'}
          hint="Bảo mật và thông tin đăng nhập"
          to="/change-password"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-wider text-emerald-700 uppercase">Lịch cá nhân</p>
              <h2 className="mt-1 text-xl font-extrabold text-slate-950">Các buổi tập sắp tới</h2>
            </div>
            <Link to="/bookings" className="text-sm font-bold text-emerald-700 hover:text-emerald-600">
              Xem tất cả
            </Link>
          </div>

          <div className="mt-5 space-y-3">
            {state === 'loading' ? (
              <LoadingRows />
            ) : upcomingSchedule.length > 0 ? (
              upcomingSchedule.slice(0, 3).map((item) => (
                <article
                  key={`${item.classId}-${item.startsAt}`}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                      <CalendarDays className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-bold text-slate-900">{item.className}</h3>
                      <p className="mt-1 text-xs text-slate-600">{formatDateTime(item.startsAt)}</p>
                    </div>
                  </div>
                  <span className="inline-flex self-start rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 sm:self-auto">
                    Đã lên lịch
                  </span>
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center">
                <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-700">Bạn chưa có lớp sắp tới.</p>
                <Link to="/bookings" className="mt-2 inline-block text-sm font-bold text-emerald-700">
                  Khám phá lớp đang mở →
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <CreditCard className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-500">Gói tập hiện tại</p>
                <h2 className="font-extrabold text-slate-900">
                  {primarySubscription?.packageName ?? 'Chưa có gói hoạt động'}
                </h2>
              </div>
            </div>
            {primarySubscription ? (
              <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                <div className="flex justify-between gap-3">
                  <span>Hiệu lực đến</span>
                  <strong>{formatDate(primarySubscription.endDate)}</strong>
                </div>
                <div className="mt-2 flex justify-between gap-3">
                  <span>Thanh toán</span>
                  <strong>{primarySubscription.paymentStatus}</strong>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm leading-6 text-slate-600">
                Chọn một gói thành viên để có thể đăng ký các lớp phù hợp.
              </p>
            )}
            <Link
              to="/memberships"
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              Quản lý gói tập <ArrowRight className="h-4 w-4" />
            </Link>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 p-5 text-slate-950 shadow-lg">
            <Clock3 className="h-6 w-6" />
            <h2 className="mt-3 text-lg font-black">Sẵn sàng cho buổi tập mới?</h2>
            <p className="mt-1 text-sm text-emerald-950/80">
              Tìm lớp theo môn, huấn luyện viên và khung giờ phù hợp với bạn.
            </p>
            <Link
              to="/bookings"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white"
            >
              Khám phá lớp <ArrowRight className="h-4 w-4" />
            </Link>
          </section>
        </div>
      </section>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  hint,
  to,
}: {
  icon: typeof CreditCard;
  label: string;
  value: string;
  hint: string;
  to: string;
}) {
  return (
    <Link
      to={to}
      className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition group-hover:bg-emerald-600 group-hover:text-white">
          <Icon className="h-5 w-5" />
        </span>
        <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-600" />
      </div>
      <p className="mt-4 text-xs font-bold tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 truncate text-xl font-black text-slate-950">{value}</p>
      <p className="mt-1 truncate text-xs text-slate-500">{hint}</p>
    </Link>
  );
}

function LoadingRows() {
  return (
    <div className="space-y-3" aria-label="Đang tải lịch hội viên">
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-20 animate-pulse rounded-2xl bg-slate-100" />
      ))}
    </div>
  );
}
