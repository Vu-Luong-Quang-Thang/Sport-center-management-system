import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Dumbbell,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { SiteFooter } from '@/components/public/SiteFooter';
import { SiteHeader } from '@/components/public/SiteHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { PricingCardsSkeleton, Skeleton } from '@/components/ui/LoadingSkeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/features/auth';
import { apiClient } from '@/lib/apiClient';
import { formatNumber, formatVnd } from '@/lib/formatters';
import { getRoleHomePath } from '@/lib/roles';

interface PublicSportItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
}

interface PublicPackageFeature {
  id: string;
  text: string;
  isHighlighted?: boolean;
}

interface PublicPackageItem {
  id: string;
  name: string;
  tagline: string | null;
  packageType?: string | null;
  monthlyPrice: number | null;
  yearlyPrice: number | null;
  description: string | null;
  features?: PublicPackageFeature[];
}

interface PublicFacilityItem {
  id: string;
  name: string;
  address: string | null;
  hotline: string | null;
  imageUrl?: string | null;
}

interface PublicAvailableClassItem {
  id: string;
  sportName: string | null;
  coachName: string | null;
  availableSpots: number;
}

type BillingCycle = 'monthly' | 'yearly';

const VALUE_PILLARS = [
  {
    icon: Dumbbell,
    title: 'Đa bộ môn chuẩn thi đấu',
    desc: 'Không gian Gym, Yoga, Cầu lông và Hồ bơi đầu tư bài bản, đáp ứng trọn vẹn nhu cầu rèn luyện hàng ngày.',
  },
  {
    icon: CalendarCheck2,
    title: 'Đặt lớp theo sĩ số thực',
    desc: 'Theo dõi chỗ trống theo thời gian thực, xác nhận đăng ký tức thì và tự động xếp danh sách chờ khi lớp đầy.',
  },
  {
    icon: CreditCard,
    title: 'Gói hội viên minh bạch',
    desc: 'Linh hoạt lựa chọn gói theo tháng hoặc theo năm, chủ động gia hạn và quản lý quyền lợi ngay trên tài khoản.',
  },
  {
    icon: ShieldCheck,
    title: 'Vận hành 4 vai trò đồng bộ',
    desc: 'Kết nối liền mạch giữa Quản lý trung tâm, Lễ tân, Huấn luyện viên và Hội viên trên cùng một hệ thống.',
  },
] as const;

const FAQ_ITEMS = [
  {
    id: 'faq-register',
    question: 'Làm thế nào để đăng ký tài khoản hội viên SmartGym?',
    answer:
      'Bạn có thể tự đăng ký trực tuyến trong chưa đầy 1 phút qua nút "Đăng ký ngay" hoặc đến trực tiếp quầy lễ tân tại bất kỳ cơ sở SmartGym nào để được hỗ trợ mở tài khoản và kích hoạt gói tập.',
  },
  {
    id: 'faq-billing',
    question: 'Sự khác biệt giữa gói tập theo tháng và theo năm là gì?',
    answer:
      'Gói theo tháng phù hợp khi bạn muốn trải nghiệm linh hoạt ngắn hạn. Gói theo năm giúp tiết kiệm đáng kể chi phí trung bình mỗi tháng và đảm bảo quyền lợi tập luyện xuyên suốt 12 tháng.',
  },
  {
    id: 'faq-waitlist',
    question: 'Nếu lớp học nhóm đã đủ sĩ số thì tôi có thể đăng ký không?',
    answer:
      'Có. Khi lớp học hết chỗ, hệ thống sẽ tự động đưa bạn vào danh sách chờ. Ngay khi có hội viên hủy chỗ, hệ thống sẽ tự động đôn người đứng đầu danh sách chờ lên trạng thái đã xác nhận.',
  },
  {
    id: 'faq-cancel',
    question: 'Tôi có thể hủy đặt lớp đã đăng ký trước đó không?',
    answer:
      'Hội viên có thể chủ động hủy đặt chỗ trong mục "Đặt lớp & Lịch học" trước thời điểm lớp bắt đầu để nhường chỗ cho các hội viên khác.',
  },
  {
    id: 'faq-frontdesk',
    question: 'Lễ tân tại quầy hỗ trợ những dịch vụ nào?',
    answer:
      'Quầy lễ tân hỗ trợ đăng ký hội viên mới, tư vấn và kích hoạt gói tập, gia hạn hợp đồng cũng như hỗ trợ đặt lớp trực tiếp tại cơ sở.',
  },
] as const;

const LOCAL_SPORT_IMAGES = [
  '/images/sport-gym.jpg',
  '/images/sport-yoga.jpg',
  '/images/sport-court.jpg',
  '/images/sport-swim.jpg',
] as const;

function resolveSportImage(name: string, index: number): string {
  const lower = name.toLowerCase();
  if (lower.includes('yoga') || lower.includes('pilates')) return '/images/sport-yoga.jpg';
  if (lower.includes('swim') || lower.includes('bơi') || lower.includes('aqua')) {
    return '/images/sport-swim.jpg';
  }
  if (
    lower.includes('badminton') ||
    lower.includes('cầu lông') ||
    lower.includes('bóng') ||
    lower.includes('tennis')
  ) {
    return '/images/sport-court.jpg';
  }
  if (lower.includes('gym') || lower.includes('fitness')) return '/images/sport-gym.jpg';
  return LOCAL_SPORT_IMAGES[index % LOCAL_SPORT_IMAGES.length];
}

function resolvePackagePrice(
  pkg: PublicPackageItem,
  billing: BillingCycle,
): { primary: string; unit: string | null; secondary: string | null } {
  const hasMonthly = pkg.monthlyPrice !== null && pkg.monthlyPrice > 0;
  const hasYearly = pkg.yearlyPrice !== null && pkg.yearlyPrice > 0;

  if (billing === 'yearly') {
    if (hasYearly) {
      return {
        primary: formatVnd(pkg.yearlyPrice),
        unit: '/ năm',
        secondary: hasMonthly ? `Hoặc ${formatVnd(pkg.monthlyPrice)} / tháng` : 'Áp dụng thanh toán theo năm',
      };
    }
    if (hasMonthly) {
      return {
        primary: formatVnd(pkg.monthlyPrice),
        unit: '/ tháng',
        secondary: 'Chỉ áp dụng chu kỳ theo tháng',
      };
    }
  } else {
    if (hasMonthly) {
      return {
        primary: formatVnd(pkg.monthlyPrice),
        unit: '/ tháng',
        secondary: hasYearly ? `Hoặc ${formatVnd(pkg.yearlyPrice)} / năm` : null,
      };
    }
    if (hasYearly) {
      return {
        primary: formatVnd(pkg.yearlyPrice),
        unit: '/ năm',
        secondary: 'Chỉ áp dụng chu kỳ theo năm',
      };
    }
  }

  return { primary: 'Liên hệ', unit: null, secondary: null };
}

export function HomePage() {
  const { isAuthenticated, role } = useAuth();
  const [sports, setSports] = useState<PublicSportItem[]>([]);
  const [packages, setPackages] = useState<PublicPackageItem[]>([]);
  const [facilities, setFacilities] = useState<PublicFacilityItem[]>([]);
  const [availableClasses, setAvailableClasses] = useState<PublicAvailableClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [billing, setBilling] = useState<BillingCycle>('monthly');
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0].id);

  useEffect(() => {
    const controller = new AbortController();

    async function loadPublicCatalog() {
      setLoading(true);
      const [sportsRes, packagesRes, facilitiesRes, classesRes] = await Promise.allSettled([
        apiClient.get<PublicSportItem[]>('/api/sports', {
          skipAuth: true,
          signal: controller.signal,
        }),
        apiClient.get<PublicPackageItem[]>('/api/packages', {
          skipAuth: true,
          signal: controller.signal,
        }),
        apiClient.get<PublicFacilityItem[]>('/api/facilities', {
          skipAuth: true,
          signal: controller.signal,
        }),
        apiClient.get<PublicAvailableClassItem[]>('/api/classes/available', {
          skipAuth: true,
          signal: controller.signal,
        }),
      ]);

      if (controller.signal.aborted) return;

      if (sportsRes.status === 'fulfilled' && Array.isArray(sportsRes.value)) {
        setSports(sportsRes.value);
      }
      if (packagesRes.status === 'fulfilled' && Array.isArray(packagesRes.value)) {
        setPackages(packagesRes.value);
      }
      if (facilitiesRes.status === 'fulfilled' && Array.isArray(facilitiesRes.value)) {
        setFacilities(facilitiesRes.value);
      }
      if (classesRes.status === 'fulfilled' && Array.isArray(classesRes.value)) {
        setAvailableClasses(classesRes.value);
      }

      setLoading(false);
    }

    void loadPublicCatalog();
    return () => controller.abort();
  }, []);

  const dashboardPath = getRoleHomePath(role);

  const totalOpenSeats = useMemo(
    () => availableClasses.reduce((sum, item) => sum + Math.max(0, item.availableSpots || 0), 0),
    [availableClasses],
  );

  const visibleSports = useMemo(() => sports.slice(0, 6), [sports]);
  const visiblePackages = useMemo(() => packages.slice(0, 3), [packages]);
  const hasAnyYearlyPrice = useMemo(
    () => packages.some((pkg) => pkg.yearlyPrice !== null && pkg.yearlyPrice > 0),
    [packages],
  );

  const primaryHotline = facilities.find((f) => f.hotline)?.hotline ?? null;
  const primaryAddress = facilities.find((f) => f.address)?.address ?? null;

  return (
    <div id="top" className="min-h-screen bg-white text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-emerald-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Bỏ qua đến nội dung chính
      </a>

      <SiteHeader />

      <main id="main-content">
        {/* 1. Full-Bleed Athletic Hero (Modeled on Sport_Center-main Hero + Inline Stats) */}
        <section className="relative flex min-h-[88vh] items-center overflow-hidden bg-slate-950 pt-24 pb-16 text-white sm:pt-28 sm:pb-20">
          <img
            src="/images/hero-bg.jpg"
            alt="Không gian tập luyện hiện đại tại SmartGym"
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/80 to-slate-950/45"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/30"
          />

          <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl space-y-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-4 py-1.5 text-xs font-bold tracking-wider text-emerald-300 uppercase backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Trung tâm Thể thao Đa bộ môn · SmartGym
              </span>

              <h1 className="font-display text-4xl leading-[1.1] font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Năng lượng cho
                <br />
                <span className="bg-gradient-to-r from-emerald-400 to-teal-200 bg-clip-text text-transparent">
                  mọi chuyển động.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Trải nghiệm hệ thống Gym, Yoga, Cầu lông và Hồ bơi đạt chuẩn. Đăng ký gói hội viên,
                đặt lịch lớp nhóm theo sĩ số thực và theo dõi lịch tập dễ dàng trên một nền tảng
                duy nhất.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to={isAuthenticated ? dashboardPath : '/register'}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  {isAuthenticated ? 'Mở bảng điều khiển' : 'Bắt đầu tập luyện ngay'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#packages"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  Xem bảng giá hội viên
                </a>
              </div>

              {/* Live Inline Stats Strip */}
              <div className="grid max-w-2xl grid-cols-2 gap-4 border-t border-white/15 pt-8 sm:grid-cols-4">
                {[
                  {
                    value: loading ? '…' : formatNumber(sports.length),
                    label: 'Bộ môn hoạt động',
                  },
                  {
                    value: loading ? '…' : formatNumber(facilities.length),
                    label: 'Cơ sở tập luyện',
                  },
                  {
                    value: loading ? '…' : formatNumber(availableClasses.length),
                    label: 'Lớp đang mở đăng ký',
                  },
                  {
                    value: loading ? '…' : formatNumber(totalOpenSeats),
                    label: 'Chỗ trống hiện có',
                  },
                ].map((stat) => (
                  <div key={stat.label} className="space-y-1">
                    <p className="font-display text-2xl font-extrabold text-emerald-400 tabular-nums sm:text-3xl">
                      {stat.value}
                    </p>
                    <p className="text-xs font-medium text-slate-300">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 2. 4-Column Value Pillars (Modeled on HomePageFeatures.tsx) */}
        <section className="border-b border-slate-100 bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Trải nghiệm khác biệt
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Tại sao hội viên chọn SmartGym?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Thiết kế tối ưu cho trải nghiệm luyện tập hiện đại — rõ ràng từng gói tập, chính xác
                từng khung giờ lớp học.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {VALUE_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="group rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition-shadow hover:border-emerald-200 hover:shadow-md"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 font-display text-base font-bold text-slate-900">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{pillar.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. About / Ecosystem Overview (Modeled on HomePageAboutSection.tsx) */}
        <section id="about" className="scroll-mt-20 bg-slate-50 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="relative lg:col-span-6">
                <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-900 shadow-xl">
                  <img
                    src="/images/sport-gym.jpg"
                    alt="Khu vực luyện tập đa năng SmartGym"
                    className="h-[360px] w-full object-cover sm:h-[430px]"
                  />
                </div>
                <div className="mt-4 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-md sm:absolute sm:right-6 sm:bottom-6 sm:mt-0 sm:max-w-xs">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">
                      Quản trị tập trung 4 vai trò
                    </p>
                    <p className="text-xs text-slate-500">
                      Quản lý · Lễ tân · Huấn luyện viên · Hội viên
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-6 lg:col-span-6">
                <div className="flex items-start gap-3.5">
                  <span
                    aria-hidden="true"
                    className="mt-1 h-12 w-1.5 shrink-0 rounded-full bg-emerald-600"
                  />
                  <div>
                    <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                      Hệ sinh thái SmartGym
                    </p>
                    <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                      Không gian rèn luyện chuẩn mực, vận hành số hóa toàn diện
                    </h2>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                  Mỗi cơ sở SmartGym được xây dựng theo tiêu chuẩn hiện đại với phân khu tách biệt
                  cho từng bộ môn. Từ khâu tiếp đón tại quầy lễ tân, phân công lịch giảng dạy của
                  huấn luyện viên đến thao tác đặt lớp trực tuyến của hội viên — tất cả đều đồng bộ
                  tức thì.
                </p>

                <div className="grid grid-cols-2 gap-4 pt-2">
                  {[
                    {
                      value: loading ? '…' : formatNumber(sports.length),
                      label: 'Bộ môn chuyên biệt',
                    },
                    {
                      value: loading ? '…' : formatNumber(packages.length),
                      label: 'Gói hội viên đang mở',
                    },
                    {
                      value: loading ? '…' : formatNumber(facilities.length),
                      label: 'Cơ sở đang hoạt động',
                    },
                    {
                      value: loading ? '…' : formatNumber(availableClasses.length),
                      label: 'Lớp nhóm sắp diễn ra',
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
                    >
                      <p className="font-display text-2xl font-extrabold text-slate-900 tabular-nums">
                        {item.value}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-500">{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Sports Photo Grid (Modeled on HomePageSportsGrid.tsx) */}
        <section id="sports" className="scroll-mt-20 bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <StatusBadge tone="emerald">
                  {loading ? 'Đang cập nhật bộ môn' : `${sports.length} bộ môn đang hoạt động`}
                </StatusBadge>
                <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                  Khám phá các bộ môn tại SmartGym
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-slate-600">
                Danh mục bộ môn được đồng bộ trực tiếp từ hệ thống quản trị trung tâm. Chọn bộ môn
                yêu thích và đặt lịch lớp ngay hôm nay.
              </p>
            </div>

            {loading ? (
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-64 w-full rounded-2xl" />
                ))}
              </div>
            ) : visibleSports.length === 0 ? (
              <EmptyState
                icon={Dumbbell}
                title="Chưa có bộ môn đang hoạt động"
                description="Danh mục bộ môn đang được quản lý trung tâm cập nhật. Vui lòng quay lại sau."
                className="mt-10"
              />
            ) : (
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visibleSports.map((sport, index) => (
                  <Link
                    key={sport.id}
                    to={isAuthenticated ? '/bookings' : '/register'}
                    className="group relative flex h-64 flex-col justify-end overflow-hidden rounded-2xl bg-slate-900 shadow-sm transition-shadow hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
                  >
                    <img
                      src={sport.imageUrl || resolveSportImage(sport.name, index)}
                      alt={sport.name}
                      onError={(event) => {
                        const fallback = resolveSportImage(sport.name, index);
                        if (!event.currentTarget.src.endsWith(fallback)) {
                          event.currentTarget.src = fallback;
                        }
                      }}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent"
                    />
                    <div className="relative z-10 p-6">
                      <h3 className="font-display text-xl font-bold text-white">{sport.name}</h3>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-200">
                        {sport.description ||
                          'Chương trình tập luyện bài bản phù hợp cho nhiều cấp độ hội viên.'}
                      </p>
                      <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                        {isAuthenticated ? 'Xem lịch lớp mở' : 'Đăng ký tham gia'}
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 5. Membership Packages with Billing Toggle (Modeled on MembershipPricingGrid.tsx) */}
        <section id="packages" className="scroll-mt-20 border-t border-slate-200/80 bg-slate-50 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Bảng giá hội viên
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Gói tập thành viên linh hoạt
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Chọn gói tập phù hợp với mục tiêu rèn luyện của bạn — hiển thị minh bạch theo dữ
                liệu hiện hành của trung tâm.
              </p>

              {hasAnyYearlyPrice ? (
                <div
                  role="group"
                  aria-label="Chọn chu kỳ thanh toán"
                  className="mt-6 inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
                >
                  <button
                    type="button"
                    aria-pressed={billing === 'monthly'}
                    onClick={() => setBilling('monthly')}
                    className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      billing === 'monthly'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Theo tháng
                  </button>
                  <button
                    type="button"
                    aria-pressed={billing === 'yearly'}
                    onClick={() => setBilling('yearly')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      billing === 'yearly'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Theo năm
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        billing === 'yearly'
                          ? 'bg-white/20 text-white'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      Tiết kiệm
                    </span>
                  </button>
                </div>
              ) : null}
            </div>

            <div className="mt-12">
              {loading ? (
                <PricingCardsSkeleton count={3} />
              ) : visiblePackages.length === 0 ? (
                <EmptyState
                  icon={CreditCard}
                  title="Chưa có gói tập đang mở bán"
                  description="Bảng giá gói hội viên đang được cập nhật. Vui lòng liên hệ quầy lễ tân hoặc quay lại sau."
                />
              ) : (
                <div className="grid gap-6 lg:grid-cols-3">
                  {visiblePackages.map((pkg, idx) => {
                    const highlighted = visiblePackages.length >= 2 && idx === 1;
                    const price = resolvePackagePrice(pkg, billing);
                    const features = pkg.features?.filter((f) => f.text.trim().length > 0) ?? [];

                    return (
                      <div
                        key={pkg.id}
                        className={`relative flex flex-col justify-between rounded-2xl border p-7 transition-shadow ${
                          highlighted
                            ? 'border-emerald-500 bg-slate-900 text-white shadow-xl shadow-slate-900/15 ring-1 ring-emerald-500/40'
                            : 'border-slate-200/90 bg-white text-slate-900 shadow-xs hover:shadow-md'
                        }`}
                      >
                        {highlighted ? (
                          <span className="absolute -top-3 right-6 rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-bold tracking-wide text-slate-950 uppercase shadow-sm">
                            Phổ biến nhất
                          </span>
                        ) : null}

                        <div>
                          <h3 className="font-display text-xl font-bold">{pkg.name}</h3>
                          {pkg.tagline ? (
                            <p
                              className={`mt-1 text-xs font-medium ${
                                highlighted ? 'text-emerald-300' : 'text-emerald-700'
                              }`}
                            >
                              {pkg.tagline}
                            </p>
                          ) : null}

                          <div className="mt-6 flex items-baseline gap-1.5">
                            <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
                              {price.primary}
                            </span>
                            {price.unit ? (
                              <span
                                className={`text-xs font-medium ${
                                  highlighted ? 'text-slate-400' : 'text-slate-500'
                                }`}
                              >
                                {price.unit}
                              </span>
                            ) : null}
                          </div>

                          {price.secondary ? (
                            <p
                              className={`mt-1.5 text-xs tabular-nums ${
                                highlighted ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              {price.secondary}
                            </p>
                          ) : null}

                          <div
                            className={`my-6 border-t ${
                              highlighted ? 'border-slate-800' : 'border-slate-100'
                            }`}
                          />

                          {features.length > 0 ? (
                            <ul className="space-y-3">
                              {features.slice(0, 6).map((feature) => (
                                <li key={feature.id} className="flex items-start gap-2.5 text-sm">
                                  <Check
                                    aria-hidden="true"
                                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                                      highlighted ? 'text-emerald-400' : 'text-emerald-600'
                                    }`}
                                  />
                                  <span
                                    className={
                                      highlighted ? 'text-slate-200' : 'text-slate-700'
                                    }
                                  >
                                    {feature.text}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p
                              className={`text-sm leading-relaxed ${
                                highlighted ? 'text-slate-300' : 'text-slate-600'
                              }`}
                            >
                              {pkg.description ||
                                'Quyền lợi truy cập các tiện ích tiêu chuẩn và tham gia lớp nhóm tại trung tâm.'}
                            </p>
                          )}
                        </div>

                        <Link
                          to={isAuthenticated ? '/memberships' : '/register'}
                          className={`mt-8 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 ${
                            highlighted
                              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 focus-visible:ring-offset-slate-900'
                              : 'bg-slate-900 text-white hover:bg-emerald-600'
                          }`}
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          {isAuthenticated ? 'Xem & đăng ký gói' : 'Chọn gói này'}
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 6. Facilities Section */}
        <section id="facilities" className="scroll-mt-20 bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                  Hệ thống cơ sở
                </p>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                  Không gian tập luyện thuận tiện
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-slate-600">
                Các cơ sở SmartGym đều trang bị đầy đủ phòng tập, quầy lễ tân hỗ trợ trực tiếp và
                lịch lớp mở đều đặn mỗi ngày.
              </p>
            </div>

            {loading ? (
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 2 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-44 w-full rounded-2xl" />
                ))}
              </div>
            ) : facilities.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="Đang cập nhật danh sách cơ sở"
                description="Thông tin địa chỉ và hotline các cơ sở SmartGym sẽ hiển thị tại đây."
                className="mt-10"
              />
            ) : (
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {facilities.map((facility) => (
                  <div
                    key={facility.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/50 p-6 transition-shadow hover:border-emerald-200 hover:bg-white hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                          <Building2 className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <StatusBadge tone="emerald" dot>
                          Đang hoạt động
                        </StatusBadge>
                      </div>

                      <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                        {facility.name}
                      </h3>

                      {facility.address ? (
                        <p className="mt-2.5 flex items-start gap-2 text-sm leading-relaxed text-slate-600">
                          <MapPin
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                          <span>{facility.address}</span>
                        </p>
                      ) : null}
                    </div>

                    {facility.hotline ? (
                      <div className="mt-5 flex items-center gap-2 border-t border-slate-200/80 pt-3.5 text-xs font-semibold text-slate-700 tabular-nums">
                        <Phone className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Hotline: {facility.hotline}</span>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 7. FAQ Accordion (Modeled on FAQSection.tsx) */}
        <section id="faq" className="scroll-mt-20 border-t border-slate-200/80 bg-slate-50 py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Giải đáp thắc mắc
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Câu hỏi thường gặp
              </h2>
              <p className="mt-3 text-sm text-slate-600 sm:text-base">
                Những thông tin quan trọng về đăng ký hội viên, gói tập và quy trình đặt lớp tại
                SmartGym.
              </p>
            </div>

            <div className="mt-10 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
              {FAQ_ITEMS.map((item) => {
                const isOpen = openFaqId === item.id;
                const panelId = `${item.id}-panel`;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                      className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-slate-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-inset"
                    >
                      <span className="font-display text-sm font-bold text-slate-900 sm:text-base">
                        {item.question}
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-emerald-600' : ''
                        }`}
                      />
                    </button>
                    {isOpen ? (
                      <div id={panelId} className="px-6 pb-5 text-sm leading-relaxed text-slate-600">
                        {item.answer}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 8. Dark Rounded CTA Banner (Modeled on CTABanner.tsx — real navigation CTAs) */}
        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-3xl bg-slate-900 px-6 py-14 text-center text-white shadow-xl sm:px-12 sm:py-16">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-teal-500/15 blur-3xl"
              />

              <div className="relative z-10 mx-auto max-w-2xl space-y-6">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1 text-xs font-bold tracking-wider text-emerald-300 uppercase">
                  Sẵn sàng bứt phá
                </span>
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  Bắt đầu hành trình rèn luyện cùng SmartGym ngay hôm nay
                </h2>
                <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
                  Tạo tài khoản hội viên trực tuyến để chọn gói tập phù hợp, theo dõi lịch lớp hàng
                  tuần và đặt chỗ chỉ với vài thao tác.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Link
                    to={isAuthenticated ? dashboardPath : '/register'}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
                  >
                    {isAuthenticated ? 'Đi tới bảng điều khiển' : 'Đăng ký tài khoản miễn phí'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  {!isAuthenticated ? (
                    <Link
                      to="/login"
                      className="rounded-xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    >
                      Đã có tài khoản? Đăng nhập
                    </Link>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-slate-300">
                  {[
                    'Kích hoạt tài khoản nhanh chóng',
                    'Sĩ số lớp cập nhật theo thời gian thực',
                    'Hỗ trợ trực tiếp tại mọi cơ sở',
                  ].map((item) => (
                    <span key={item} className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter
        sportNames={sports.map((s) => s.name)}
        primaryHotline={primaryHotline}
        primaryAddress={primaryAddress}
      />
    </div>
  );
}
