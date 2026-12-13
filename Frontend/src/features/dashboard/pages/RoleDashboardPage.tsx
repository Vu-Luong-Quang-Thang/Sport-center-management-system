import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Fingerprint,
  KeyRound,
  Receipt,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { Button, PageHeader, SectionCard, StatusBadge } from '@/components/ui';
import { authApi, useAuth } from '@/features/auth';
import { getApiBaseUrl } from '@/lib/env';
import { ROLE_LABELS, USER_ROLES, type UserRole } from '@/lib/roles';

interface RoleDashboardPageProps {
  expectedRole: UserRole;
}

interface RoleSummaryConfig {
  eyebrow: string;
  headline: string;
  subtitle: string;
  primaryCta: { label: string; to: string };
  permissions: string[];
  shortcuts: Array<{
    label: string;
    desc: string;
    tag: string;
    to: string;
    icon: typeof Users;
  }>;
}

const ROLE_SUMMARIES: Record<UserRole, RoleSummaryConfig> = {
  [USER_ROLES.CENTER_MANAGER]: {
    eyebrow: 'S11 · Quản lý trung tâm',
    headline: 'Bảng điều khiển Quản lý trung tâm',
    subtitle:
      'Giám sát nhân sự, gói tập, bộ môn, cơ sở, lịch lớp, thanh toán và nhật ký vận hành toàn hệ thống.',
    primaryCta: { label: 'Quản lý Bộ môn & Cơ sở', to: '/catalog' },
    permissions: [
      'Quản lý tài khoản nhân sự, HLV & hội viên (Flow 1)',
      'Cấu hình bộ môn, cơ sở, gói tập & phê duyệt lịch lớp (Flow 2)',
      'Theo dõi doanh thu, hóa đơn VNPay & nhật ký Audit (Flow 3)',
    ],
    shortcuts: [
      {
        label: 'Quản lý tài khoản',
        desc: 'Tạo nhân sự, quản lý hồ sơ và trạng thái hoạt động.',
        tag: 'Flow 1',
        to: '/users',
        icon: Users,
      },
      {
        label: 'Bộ môn & Cơ sở',
        desc: 'Cấu hình bộ môn, cơ sở, chuyên môn HLV và bảng giá.',
        tag: 'Flow 2',
        to: '/catalog',
        icon: Building2,
      },
      {
        label: 'Lịch lớp & Phê duyệt',
        desc: 'Tạo lớp định kỳ và duyệt đề xuất mở lớp từ HLV.',
        tag: 'Flow 2',
        to: '/scheduling',
        icon: CalendarDays,
      },
      {
        label: 'Gói tập & Hội viên',
        desc: 'Quản lý danh mục gói tập và vòng đời đăng ký.',
        tag: 'Flow 1',
        to: '/memberships',
        icon: CreditCard,
      },
      {
        label: 'Thanh toán & Hóa đơn',
        desc: 'Theo dõi hóa đơn, thanh toán VNPay và in biên nhận.',
        tag: 'Flow 3',
        to: '/payments',
        icon: Receipt,
      },
      {
        label: 'Báo cáo & Nhật ký',
        desc: 'Xem nhật ký hệ thống (Audit Logs) và báo cáo điều hành.',
        tag: 'Flow 3',
        to: '/reports',
        icon: BarChart3,
      },
    ],
  },
  [USER_ROLES.RECEPTIONIST]: {
    eyebrow: 'S12 · Quầy lễ tân',
    headline: 'Không gian làm việc Lễ tân',
    subtitle:
      'Hỗ trợ đăng ký hội viên tại quầy, thu phí gói tập, xuất biên nhận và theo dõi lịch lớp trong ngày.',
    primaryCta: { label: 'Đăng ký khách tại quầy', to: '/front-desk' },
    permissions: [
      'Đăng ký tài khoản và kích hoạt gói tập tại quầy (Flow 1)',
      'Tra cứu lịch lớp, sĩ số học viên và danh sách chờ (Flow 2)',
      'Thu tiền hóa đơn, đối soát VNPay và in biên nhận (Flow 3)',
    ],
    shortcuts: [
      {
        label: 'Đăng ký tại quầy',
        desc: 'Tạo tài khoản và đăng ký gói tập nhanh cho khách đến quầy.',
        tag: 'Flow 1',
        to: '/front-desk',
        icon: UserCheck,
      },
      {
        label: 'Thanh toán & Hóa đơn',
        desc: 'Theo dõi hóa đơn, thu tiền và in biên nhận cho hội viên.',
        tag: 'Flow 3',
        to: '/payments',
        icon: Receipt,
      },
      {
        label: 'Hồ sơ & Gói tập',
        desc: 'Tra cứu gói tập, gia hạn hoặc hỗ trợ hủy gói hội viên.',
        tag: 'Flow 1',
        to: '/memberships',
        icon: CreditCard,
      },
      {
        label: 'Đặt lớp & Lịch học',
        desc: 'Xem lịch lớp hoạt động và danh sách sĩ số từng buổi.',
        tag: 'Flow 2',
        to: '/bookings',
        icon: ShieldCheck,
      },
      {
        label: 'Bộ môn & Cơ sở',
        desc: 'Tra cứu danh mục bộ môn và thông tin cơ sở tập luyện.',
        tag: 'Flow 2',
        to: '/catalog',
        icon: Building2,
      },
      {
        label: 'Đổi mật khẩu',
        desc: 'Cập nhật mật khẩu bảo mật cho tài khoản lễ tân.',
        tag: 'Tài khoản',
        to: '/change-password',
        icon: KeyRound,
      },
    ],
  },
  [USER_ROLES.COACH]: {
    eyebrow: 'S13 · Huấn luyện viên',
    headline: 'Không gian Huấn luyện viên',
    subtitle:
      'Theo dõi lịch giảng dạy theo tuần, đề xuất mở lớp mới và kiểm tra danh sách học viên đã xác nhận.',
    primaryCta: { label: 'Xem lịch dạy & đề xuất', to: '/scheduling' },
    permissions: [
      'Gửi đề xuất mở lớp mới theo chuyên môn được phân công (Flow 2)',
      'Theo dõi lịch giảng dạy và sĩ số học viên xác nhận (Flow 2)',
      'Xem thông tin bộ môn, cơ sở và cập nhật bảo mật tài khoản',
    ],
    shortcuts: [
      {
        label: 'Lịch lớp & Đề xuất',
        desc: 'Gửi đề xuất mở lớp nhóm và theo dõi trạng thái phê duyệt.',
        tag: 'Flow 2',
        to: '/scheduling',
        icon: CalendarDays,
      },
      {
        label: 'Lịch dạy & Học viên',
        desc: 'Xem lịch giảng dạy theo tuần và sĩ số lớp đã xác nhận.',
        tag: 'Flow 2',
        to: '/bookings',
        icon: ShieldCheck,
      },
      {
        label: 'Bộ môn & Cơ sở',
        desc: 'Xem các bộ môn phụ trách và thông tin cơ sở tập luyện.',
        tag: 'Flow 2',
        to: '/catalog',
        icon: Building2,
      },
      {
        label: 'Đổi mật khẩu',
        desc: 'Cập nhật mật khẩu tài khoản huấn luyện viên.',
        tag: 'Tài khoản',
        to: '/change-password',
        icon: KeyRound,
      },
    ],
  },
  [USER_ROLES.MEMBER]: {
    eyebrow: 'Cổng Hội Viên SmartGym',
    headline: 'Trang chủ Hội viên',
    subtitle:
      'Quản lý hồ sơ cá nhân, theo dõi gói tập đang hiệu lực, đặt lịch lớp nhóm và thanh toán trực tuyến.',
    primaryCta: { label: 'Đặt lớp ngay', to: '/bookings' },
    permissions: [
      'Xem gói tập hiện tại, mua mới hoặc gia hạn gói thành viên',
      'Đặt chỗ lớp nhóm, tham gia danh sách chờ và xem lịch cá nhân',
      'Thanh toán hóa đơn qua VNPay và xem biên nhận điện tử',
    ],
    shortcuts: [
      {
        label: 'Đặt lớp & Lịch học',
        desc: 'Đặt chỗ lớp nhóm theo bộ môn, tham gia danh sách chờ và theo dõi lịch tập của bạn.',
        tag: 'Flow 2',
        to: '/bookings',
        icon: ShieldCheck,
      },
      {
        label: 'Hồ sơ & Gói tập',
        desc: 'Xem gói tập đang hiệu lực, nâng cấp hoặc gia hạn chu kỳ thành viên.',
        tag: 'Flow 1',
        to: '/memberships',
        icon: CreditCard,
      },
      {
        label: 'Thanh toán & VNPay',
        desc: 'Theo dõi hóa đơn, thanh toán online qua cổng VNPay và in biên nhận.',
        tag: 'Flow 3',
        to: '/payments',
        icon: Receipt,
      },
      {
        label: 'Bộ môn & Cơ sở',
        desc: 'Khám phá danh sách bộ môn, địa chỉ cơ sở và khung giờ hoạt động.',
        tag: 'Flow 2',
        to: '/catalog',
        icon: Building2,
      },
      {
        label: 'Đổi mật khẩu',
        desc: 'Cập nhật mật khẩu bảo vệ tài khoản hội viên bất cứ lúc nào.',
        tag: 'Tài khoản',
        to: '/change-password',
        icon: KeyRound,
      },
    ],
  },
};

export function RoleDashboardPage({ expectedRole }: RoleDashboardPageProps) {
  const { user, expiresAtUtc, refreshUser } = useAuth();
  const [apiOnline, setApiOnline] = useState<'checking' | 'online' | 'offline'>('checking');
  const [refreshing, setRefreshing] = useState(false);

  const content = ROLE_SUMMARIES[expectedRole];

  useEffect(() => {
    let active = true;
    authApi
      .checkHealth()
      .then(() => {
        if (active) setApiOnline('online');
      })
      .catch(() => {
        if (active) setApiOnline('offline');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRefreshProfile = async () => {
    setRefreshing(true);
    await refreshUser();
    setRefreshing(false);
  };

  const sessionExpiryText = expiresAtUtc
    ? new Date(expiresAtUtc).toLocaleString('vi-VN')
    : 'Phiên đang hoạt động';

  // =========================================================================
  // MEMBER PORTAL DASHBOARD — Gymaxx Editorial Athletic
  // =========================================================================
  if (expectedRole === USER_ROLES.MEMBER) {
    return (
      <div className="space-y-8">
        {/* Stark #0A0806 Athletic Welcome Banner */}
        <section className="relative overflow-hidden rounded-[2px] border border-[#0A0806] bg-[#0A0806] p-7 text-white sm:p-10">
          <img
            src="/images/hero-bg.jpg"
            alt="Không gian tập luyện SmartGym"
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A0806] via-[#0A0806]/85 to-[#0A0806]/40" />

          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 border-l-2 border-[#D6FF68] pl-3 text-[11px] font-bold tracking-[0.2em] text-[#D6FF68] uppercase">
                <span>{content.eyebrow}</span>
                {user?.memberCode ? (
                  <span className="font-mono text-white/80">· {user.memberCode}</span>
                ) : null}
              </div>
              <h1 className="font-editorial text-4xl leading-none tracking-tight text-white uppercase sm:text-5xl">
                Xin chào,{' '}
                <span className="text-[#D6FF68]">{user?.fullName ?? 'Hội viên'}</span>
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-white/75">{content.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/bookings"
                className="inline-flex items-center gap-2 rounded-[2px] bg-[#D6FF68] px-5 py-3 text-xs font-extrabold tracking-[0.14em] text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248]"
              >
                <span>Đặt lớp ngay</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/memberships"
                className="inline-flex items-center gap-2 rounded-[2px] border border-white/30 bg-white/5 px-5 py-3 text-xs font-bold tracking-[0.14em] text-white uppercase transition-colors hover:border-[#D6FF68] hover:text-[#D6FF68]"
              >
                <span>Xem gói tập</span>
              </Link>
              <button
                type="button"
                onClick={handleRefreshProfile}
                disabled={refreshing}
                title="Đồng bộ thông tin /api/auth/me"
                className="inline-flex h-[42px] items-center gap-1.5 rounded-[2px] border border-white/20 px-3.5 text-xs font-semibold text-white/80 transition-colors hover:border-white/50 hover:text-white disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Đồng bộ</span>
              </button>
            </div>
          </div>
        </section>

        {/* 3 Sharp Editorial KPI Cards on #EBE8E0 */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-[2px] border border-[#0A0806]/15 bg-white p-5">
            <p className="font-mono text-[11px] font-bold tracking-[0.16em] text-[#5F5A52] uppercase">
              Mã định danh hội viên
            </p>
            <p className="font-editorial mt-2 text-3xl tracking-tight text-[#0A0806] tabular-nums">
              {user?.memberCode ?? 'MEMBER'}
            </p>
            <p className="mt-1 truncate text-xs text-[#3A3631]">{user?.email ?? ''}</p>
          </div>

          <div className="rounded-[2px] border border-[#0A0806]/15 bg-white p-5">
            <p className="font-mono text-[11px] font-bold tracking-[0.16em] text-[#5F5A52] uppercase">
              Phiên đăng nhập JWT
            </p>
            <p className="font-display mt-2 text-2xl font-extrabold text-[#0A0806] uppercase">
              Đang hoạt động
            </p>
            <p className="mt-1 truncate text-xs text-[#3A3631] tabular-nums">
              Hết hạn: {sessionExpiryText}
            </p>
          </div>

          <div className="rounded-[2px] border border-[#0A0806]/15 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-bold tracking-[0.16em] text-[#5F5A52] uppercase">
                Kết nối hệ thống
              </p>
              <StatusBadge
                label={
                  apiOnline === 'online'
                    ? 'Healthy'
                    : apiOnline === 'offline'
                      ? 'Offline'
                      : 'Checking'
                }
                tone={
                  apiOnline === 'online'
                    ? 'emerald'
                    : apiOnline === 'offline'
                      ? 'rose'
                      : 'amber'
                }
              />
            </div>
            <p className="font-display mt-2 text-2xl font-extrabold text-[#0A0806] uppercase">
              {apiOnline === 'online'
                ? 'Đã kết nối API'
                : apiOnline === 'offline'
                  ? 'Chưa phản hồi'
                  : 'Đang kiểm tra...'}
            </p>
            <p className="mt-1 truncate font-mono text-[11px] text-[#5F5A52]">{getApiBaseUrl()}</p>
          </div>
        </div>

        {/* Structured 2-Column Quick Actions (Flow 1–3) */}
        <section className="space-y-4">
          <div className="flex items-end justify-between border-b border-[#0A0806]/15 pb-3">
            <div>
              <p className="font-mono text-[11px] font-bold tracking-[0.18em] text-[#3F6212] uppercase">
                Tiện ích hội viên
              </p>
              <h2 className="font-display text-2xl font-extrabold tracking-wide text-[#0A0806] uppercase">
                Truy cập nhanh Flow 1 – Flow 3
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-[#5F5A52]">
              {content.shortcuts.length} phân hệ
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {content.shortcuts.map((item, idx) => {
              const Icon = item.icon;
              const isFeatured = idx === 0;
              return (
                <Link
                  key={item.to + item.label}
                  to={item.to}
                  className={`group flex flex-col justify-between gap-5 rounded-[2px] border p-6 transition-all duration-150 hover:-translate-y-0.5 ${
                    isFeatured
                      ? 'border-[#0A0806] bg-[#0A0806] text-white'
                      : 'border-[#0A0806]/15 bg-white text-[#0A0806] hover:border-[#0A0806]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-[2px] ${
                        isFeatured
                          ? 'bg-[#D6FF68] text-[#0A0806]'
                          : 'bg-[#EBE8E0] text-[#0A0806] group-hover:bg-[#0A0806] group-hover:text-[#D6FF68]'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span
                      className={`rounded-[2px] px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider uppercase ${
                        isFeatured
                          ? 'bg-white/10 text-[#D6FF68]'
                          : 'bg-[#EBE8E0] text-[#3A3631]'
                      }`}
                    >
                      {item.tag}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-xl font-extrabold tracking-wide uppercase">
                      {item.label}
                    </h3>
                    <p
                      className={`mt-1.5 text-xs leading-relaxed ${
                        isFeatured ? 'text-white/75' : 'text-[#3A3631]'
                      }`}
                    >
                      {item.desc}
                    </p>
                  </div>

                  <div
                    className={`flex items-center gap-1.5 text-xs font-extrabold tracking-wider uppercase ${
                      isFeatured ? 'text-[#D6FF68]' : 'text-[#0A0806]'
                    }`}
                  >
                    <span>Mở ngay</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // INTERNAL PORTAL DASHBOARD — Figma SmartGym TailAdmin (S11 / S12 / S13)
  // =========================================================================
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={content.eyebrow}
        title={content.headline}
        description={content.subtitle}
        badge={<StatusBadge label={ROLE_LABELS[expectedRole]} tone="lime" size="md" />}
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={handleRefreshProfile}
              loading={refreshing}
              leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            >
              Đồng bộ /api/auth/me
            </Button>
            <Link
              to={content.primaryCta.to}
              className="inline-flex h-10 items-center gap-2 rounded-[var(--scms-radius-btn)] bg-[var(--scms-accent)] px-4 text-sm font-bold text-[var(--scms-accent-ink)] transition-colors hover:bg-[var(--scms-accent-hover)]"
            >
              <span>{content.primaryCta.label}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </>
        }
      />

      {/* 4-Card KPI Row — tailored for Vietnamese text & status readability without truncation */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative flex flex-col justify-between overflow-hidden rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-5 shadow-[var(--scms-shadow-card)] transition-colors hover:border-[var(--scms-border-strong)]">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-[var(--scms-accent-hover)]" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <p className="text-xs font-semibold tracking-wide text-[var(--scms-text-muted)] uppercase">
                Nhân sự đang trực
              </p>
              <p className="text-lg leading-snug font-extrabold tracking-tight break-words text-[var(--scms-text)] xl:text-xl">
                {user?.fullName ?? 'Nhân sự'}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-accent-text)]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
          {user?.email ? (
            <p
              title={user.email}
              className="mt-3 truncate text-xs text-[var(--scms-text-muted)]"
            >
              {user.email}
            </p>
          ) : null}
        </div>

        <div className="relative flex flex-col justify-between overflow-hidden rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-5 shadow-[var(--scms-shadow-card)] transition-colors hover:border-[var(--scms-border-strong)]">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-[var(--scms-orange)]" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <p className="text-xs font-semibold tracking-wide text-[var(--scms-text-muted)] uppercase">
                Vai trò &amp; Phạm vi
              </p>
              <p className="text-lg leading-snug font-extrabold tracking-tight break-words text-[var(--scms-text)] xl:text-xl">
                {ROLE_LABELS[expectedRole]}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] border border-[var(--scms-orange-border)] bg-[var(--scms-orange-bg)] text-[var(--scms-orange-text)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[var(--scms-success-text)]">
              {content.shortcuts.length} phân hệ
            </span>
            <p className="truncate text-xs text-[var(--scms-text-muted)]">
              {user?.memberCode ?? 'Tài khoản nội bộ SCMS'}
            </p>
          </div>
        </div>

        <div className="relative flex flex-col justify-between overflow-hidden rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-5 shadow-[var(--scms-shadow-card)] transition-colors hover:border-[var(--scms-border-strong)]">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-[var(--scms-info)]" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <p className="text-xs font-semibold tracking-wide text-[var(--scms-text-muted)] uppercase">
                Phiên xác thực JWT
              </p>
              <p className="text-lg leading-snug font-extrabold tracking-tight break-words text-[var(--scms-text)] xl:text-xl">
                Đang hoạt động
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] border border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] text-[var(--scms-info-text)]">
              <Fingerprint className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
          <p
            title={`Hết hạn: ${sessionExpiryText}`}
            className="mt-3 truncate text-xs text-[var(--scms-text-muted)] tabular-nums"
          >
            Hết hạn: {sessionExpiryText}
          </p>
        </div>

        <div className="relative flex flex-col justify-between overflow-hidden rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-5 shadow-[var(--scms-shadow-card)] transition-colors hover:border-[var(--scms-border-strong)]">
          <div
            aria-hidden="true"
            className={`absolute inset-x-0 top-0 h-[3px] ${
              apiOnline === 'online'
                ? 'bg-[var(--scms-success)]'
                : apiOnline === 'offline'
                  ? 'bg-[var(--scms-danger)]'
                  : 'bg-[var(--scms-warn)]'
            }`}
          />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <p className="text-xs font-semibold tracking-wide text-[var(--scms-text-muted)] uppercase">
                Trạng thái Backend API
              </p>
              <p className="text-lg leading-snug font-extrabold tracking-tight break-words text-[var(--scms-text)] xl:text-xl">
                {apiOnline === 'online'
                  ? 'Đã kết nối'
                  : apiOnline === 'offline'
                    ? 'Chưa phản hồi'
                    : 'Đang kiểm tra...'}
              </p>
            </div>
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] border ${
                apiOnline === 'online'
                  ? 'border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] text-[var(--scms-success-text)]'
                  : apiOnline === 'offline'
                    ? 'border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] text-[var(--scms-danger-text)]'
                    : 'border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] text-[var(--scms-warn-text)]'
              }`}
            >
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                apiOnline === 'online'
                  ? 'border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] text-[var(--scms-success-text)]'
                  : apiOnline === 'offline'
                    ? 'border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] text-[var(--scms-danger-text)]'
                    : 'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)]'
              }`}
            >
              {apiOnline === 'online' ? 'Healthy' : apiOnline === 'offline' ? 'Offline' : 'Checking'}
            </span>
            <p
              title={getApiBaseUrl()}
              className="truncate font-mono text-xs text-[var(--scms-text-muted)]"
            >
              {getApiBaseUrl()}
            </p>
          </div>
        </div>
      </div>

      {/* Operational Panels */}
      <div className="grid gap-6 lg:grid-cols-12">
        <SectionCard
          title="Truy cập nhanh nghiệp vụ"
          subtitle="Các phân hệ được cấp quyền theo vai trò trong SmartGym SCMS"
          actions={<StatusBadge label={`${content.shortcuts.length} chức năng`} tone="lime" />}
          className="lg:col-span-8"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {content.shortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to + item.label}
                  to={item.to}
                  className="group flex flex-col justify-between gap-4 rounded-xl border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--scms-accent-border)] hover:bg-[var(--scms-surface)]"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-accent-text)] transition-colors group-hover:bg-[var(--scms-accent)] group-hover:text-[var(--scms-accent-ink)]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="rounded-full border border-[var(--scms-border)] bg-[var(--scms-surface)] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[var(--scms-text-muted)] uppercase">
                        {item.tag}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[var(--scms-text)] group-hover:text-[var(--scms-accent-text)]">
                        {item.label}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--scms-text-muted)]">
                        {item.desc}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--scms-accent-text)]">
                    <span>Mở phân hệ</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard
          title="Phạm vi quyền hạn & Bảo mật"
          subtitle="Tóm tắt quyền RBAC của phiên hiện tại"
          className="lg:col-span-4"
        >
          <div className="space-y-5">
            <ul className="space-y-3">
              {content.permissions.map((perm) => (
                <li
                  key={perm}
                  className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--scms-text-secondary)]"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--scms-accent-text)]"
                    aria-hidden="true"
                  />
                  <span>{perm}</span>
                </li>
              ))}
            </ul>

            <div className="rounded-xl border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
              <p className="text-[11px] font-bold tracking-wider text-[var(--scms-text-muted)] uppercase">
                API Endpoint đang kết nối
              </p>
              <p className="mt-1 truncate font-mono text-xs font-semibold text-[var(--scms-text)]">
                {getApiBaseUrl()}
              </p>
              <div className="mt-3 flex items-center justify-between border-t border-[var(--scms-border)] pt-3">
                <span className="text-xs text-[var(--scms-text-muted)]">Bảo mật tài khoản</span>
                <Link
                  to="/change-password"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--scms-accent-text)] hover:underline"
                >
                  <span>Đổi mật khẩu</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
