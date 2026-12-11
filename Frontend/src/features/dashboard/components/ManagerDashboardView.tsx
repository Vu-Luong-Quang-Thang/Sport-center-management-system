import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Receipt,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { useAuth } from '@/features/auth';
import { paymentApi, type InvoiceItem } from '@/features/payments';
import {
  classBookingReportApi,
  memberRevenueReportApi,
  type ClassReportSummary,
  type MemberReportResponse,
  type RevenueReportResponse,
} from '@/features/reports';
import {
  formatDateTimeVn,
  formatInteger,
  formatPercent,
  formatVndExact,
  getMonthStartIso,
  getVietnamTodayIso,
} from '@/features/reports/components/reportFormatters';
import { schedulingApi, type ClassItem } from '@/features/scheduling';
import { ApiError } from '@/lib/apiClient';

function getElevenMonthsAgoStartIso(todayIso: string): string {
  const [yStr, mStr] = todayIso.split('-');
  const y = Number(yStr) || 2026;
  const m = (Number(mStr) || 1) - 1;
  const date = new Date(Date.UTC(y, m - 11, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

export function ManagerDashboardView() {
  const { user } = useAuth();
  const todayIso = useMemo(() => getVietnamTodayIso(), []);
  const monthStartIso = useMemo(() => getMonthStartIso(todayIso), [todayIso]);
  const twelveMonthStartIso = useMemo(() => getElevenMonthsAgoStartIso(todayIso), [todayIso]);

  const [revenue, setRevenue] = useState<RevenueReportResponse | null>(null);
  const [monthlyRevenue, setMonthlyRevenue] = useState<RevenueReportResponse | null>(null);
  const [members, setMembers] = useState<MemberReportResponse | null>(null);
  const [classes, setClasses] = useState<ClassReportSummary | null>(null);
  const [pendingProposals, setPendingProposals] = useState<ClassItem[]>([]);
  const [recentInvoices, setRecentInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    [],
  );

  const loadOverview = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const [revRes, monthlyRes, memRes, clsRes, proposalsRes, invoicesRes] = await Promise.all([
        memberRevenueReportApi.getRevenueReport(
          { from: monthStartIso, to: todayIso, groupBy: 'day' },
          controller.signal,
        ),
        memberRevenueReportApi.getRevenueReport(
          { from: twelveMonthStartIso, to: todayIso, groupBy: 'month' },
          controller.signal,
        ),
        memberRevenueReportApi.getMemberReport(
          { from: monthStartIso, to: todayIso, groupBy: 'day' },
          controller.signal,
        ),
        classBookingReportApi.getClassReport(
          { from: monthStartIso, to: todayIso },
          controller.signal,
        ),
        schedulingApi.getPendingProposals(),
        paymentApi.getInvoices({ page: 1, pageSize: 5 }, controller.signal),
      ]);

      if (controller.signal.aborted) return;
      setRevenue(revRes);
      setMonthlyRevenue(monthlyRes);
      setMembers(memRes);
      setClasses(clsRes);
      setPendingProposals(proposalsRes);
      setRecentInvoices(invoicesRes.items);
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      setError(
        err instanceof ApiError ? err.message : 'Không thể tải dữ liệu tổng quan quản trị.',
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [monthStartIso, todayIso, twelveMonthStartIso]);

  useEffect(() => {
    void loadOverview();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadOverview]);

  const timeline = monthlyRevenue?.timeline ?? [];
  const maxMonthRevenue = Math.max(1, ...timeline.map((p) => p.revenue));
  const yearRevenueTotal = timeline.reduce((sum, p) => sum + p.revenue, 0);

  return (
    <div className="space-y-6 pb-8">
      {/* Executive Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -top-12 -right-12 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                Quản lý trung tâm · SmartGym SCMS
              </span>
              <span className="text-xs font-medium text-slate-400">{dateLabel}</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Xin chào, {user?.fullName ?? 'Quản lý trung tâm'}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
              Cập nhật nhanh doanh thu tháng, tình hình hội viên, hiệu suất lớp học và hàng đợi phê duyệt.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link
              to="/reports"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/25 transition-colors hover:bg-emerald-400"
            >
              Báo cáo & Thống kê
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/scheduling/proposals"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
            >
              Duyệt đề xuất ({pendingProposals.length})
            </Link>
            <button
              type="button"
              onClick={() => void loadOverview()}
              disabled={loading}
              aria-label="Làm mới số liệu tổng quan"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {error ? <AlertBanner variant="error" title="Lỗi tải tổng quan" message={error} /> : null}

      {pendingProposals.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-3.5 text-sm text-amber-900">
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Có <strong>{pendingProposals.length} đề xuất mở lớp</strong> từ huấn luyện viên đang chờ phê duyệt.
            </span>
          </div>
          <Link
            to="/scheduling/proposals"
            className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
          >
            Xem hàng đợi duyệt
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      {/* 4 KPI Cards (matching AdminDashboard KpiCard) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:border-emerald-400 hover:shadow-md">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Doanh thu tháng này</p>
            <span className="size-2 rounded-full bg-emerald-500 transition-transform group-hover:scale-125" />
          </div>
          <div className="mt-4 space-y-2">
            <p className="truncate text-2xl font-black tracking-tight text-slate-900 tabular-nums sm:text-3xl">
              {revenue ? formatVndExact(revenue.summary.totalRevenue) : '--'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                {revenue ? `${revenue.summary.completedInvoiceCount} HĐ thu` : '--'}
              </span>
              <span className="text-xs font-medium text-slate-500">
                Chờ thu: {revenue ? formatVndExact(revenue.summary.pendingRevenue) : '--'}
              </span>
            </div>
          </div>
        </div>

        <div className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:border-emerald-400 hover:shadow-md">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Hội viên hoạt động</p>
            <span className="size-2 rounded-full bg-emerald-500 transition-transform group-hover:scale-125" />
          </div>
          <div className="mt-4 space-y-2">
            <p className="text-2xl font-black tracking-tight text-slate-900 tabular-nums sm:text-3xl">
              {members ? formatInteger(members.summary.activeAccountMembers) : '--'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                {members ? `${formatInteger(members.summary.activeSubscriptionsCount)} gói active` : '--'}
              </span>
              <span className="text-xs font-medium text-slate-500">
                +{members ? formatInteger(members.summary.newMembersInPeriod) : '--'} mới trong tháng
              </span>
            </div>
          </div>
        </div>

        <div className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:border-emerald-400 hover:shadow-md">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Lớp học & Lấp đầy</p>
            <span className="size-2 rounded-full bg-emerald-500 transition-transform group-hover:scale-125" />
          </div>
          <div className="mt-4 space-y-2">
            <p className="text-2xl font-black tracking-tight text-slate-900 tabular-nums sm:text-3xl">
              {classes ? `${formatInteger(classes.activeClasses)} lớp` : '--'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                {classes ? `${formatPercent(classes.occupancyPercent)} lấp đầy` : '--'}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {pendingProposals.length} đề xuất chờ duyệt
              </span>
            </div>
          </div>
        </div>

        <div className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:border-emerald-400 hover:shadow-md">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Tỷ lệ gia hạn</p>
            <span className="size-2 rounded-full bg-emerald-500 transition-transform group-hover:scale-125" />
          </div>
          <div className="mt-4 space-y-2">
            <p className="text-2xl font-black tracking-tight text-slate-900 tabular-nums sm:text-3xl">
              {members ? formatPercent(members.summary.renewalRatePercent) : '--%'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                {members ? `${members.summary.expiringSoonCount} sắp hết hạn` : '--'}
              </span>
              <Link to="/payments" className="text-xs font-semibold text-emerald-700 hover:underline">
                Thu ngân →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Main Chart & Recent Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Biểu đồ doanh thu 12 tháng</h2>
              <p className="text-sm text-slate-500">
                Tổng 12 tháng gần nhất:{' '}
                <strong className="text-slate-800">{formatVndExact(yearRevenueTotal)}</strong>
              </p>
            </div>
            <Link
              to="/reports"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Xem báo cáo chi tiết
            </Link>
          </div>

          {loading ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-400">
              Đang tải dữ liệu doanh thu...
            </div>
          ) : timeline.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
              Chưa có giao dịch nào được thanh toán trong 12 tháng qua.
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-end">
              <div className="flex h-60 items-end gap-2">
                {timeline.map((point) => (
                  <div
                    key={point.periodKey}
                    className="flex h-full min-w-0 flex-1 flex-col items-stretch justify-end"
                  >
                    <div
                      title={`${point.label}: ${formatVndExact(point.revenue)} (${point.invoiceCount} hóa đơn)`}
                      className="w-full rounded-t-md bg-emerald-500/85 transition-all hover:bg-emerald-600"
                      style={{
                        height: `${Math.max(4, Math.round((point.revenue / maxMonthRevenue) * 100))}%`,
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between gap-1">
                {timeline.map((point) => (
                  <span
                    key={point.periodKey}
                    className="flex-1 truncate text-center text-[10px] font-medium text-slate-500"
                  >
                    {point.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="mb-5 text-lg font-bold text-slate-900">Giao dịch hóa đơn gần đây</h2>

          <div className="flex flex-1 flex-col gap-4">
            {loading ? (
              <p className="text-sm text-slate-400">Đang tải hóa đơn...</p>
            ) : recentInvoices.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                Chưa có giao dịch hóa đơn nào được ghi nhận.
              </div>
            ) : (
              recentInvoices.map((inv) => {
                const isCompleted = inv.status.toLowerCase() === 'completed';
                return (
                  <div key={inv.id} className="flex items-start gap-3">
                    <div
                      className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                        isCompleted
                          ? 'bg-emerald-50 text-emerald-600'
                          : 'bg-amber-50 text-amber-600'
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Clock className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {inv.memberName ?? 'Hội viên'} · {inv.invoiceNumber}
                      </p>
                      <p className="text-xs font-bold text-emerald-700 tabular-nums">
                        {formatVndExact(inv.totalAmount)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {formatDateTimeVn(inv.paidAt ?? inv.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <Link
            to="/payments"
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <Receipt className="h-4 w-4 text-emerald-600" />
            Xem toàn bộ hóa đơn
          </Link>
        </div>
      </div>

      {/* Quick Navigation Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Quản lý tài khoản',
            desc: 'Nhân sự, hội viên, vai trò & khóa/mở tài khoản.',
            to: '/users',
            icon: Users,
          },
          {
            label: 'Bộ môn & Cơ sở',
            desc: 'Cấu hình bộ môn, phòng tập, chuyên môn HLV & giá.',
            to: '/catalog',
            icon: Building2,
          },
          {
            label: 'Lịch lớp & Phê duyệt',
            desc: 'Tạo lớp định kỳ, dời lịch và duyệt đề xuất HLV.',
            to: '/scheduling',
            icon: CalendarDays,
          },
          {
            label: 'Gói tập & Báo cáo',
            desc: 'Vòng đời gói tập, xuất báo cáo PDF/Excel & Audit.',
            to: '/memberships',
            icon: CreditCard,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="group flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{item.label}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
