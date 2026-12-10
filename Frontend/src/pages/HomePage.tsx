import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CalendarCheck2,
  Check,
  ChevronDown,
  CreditCard,
  MapPin,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { SiteFooter } from '@/components/public/SiteFooter';
import { SiteHeader } from '@/components/public/SiteHeader';
import { useAuth } from '@/features/auth';
import { apiClient } from '@/lib/apiClient';
import { formatVnd } from '@/lib/formatters';
import { getRoleHomePath } from '@/lib/roles';

interface PublicSportItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
}

interface PublicPackageFeature {
  id?: string;
  text: string;
  isHighlighted?: boolean;
}

interface PublicPackageItem {
  id: string;
  name: string;
  tagline: string | null;
  monthlyPrice: number | null;
  yearlyPrice: number | null;
  description: string | null;
  features?: PublicPackageFeature[];
}

interface PublicFacilityItem {
  id: string;
  name: string;
  address: string;
  hotline: string | null;
}

const FALLBACK_SPORTS: Array<PublicSportItem & { localImage: string }> = [
  {
    id: 'gym',
    name: 'Gym & Fitness',
    description:
      'Khu vực tạ tự do, máy cardio hiện đại cùng các lớp HIIT và tăng cường sức bền theo nhóm.',
    imageUrl: null,
    localImage: '/images/sport-gym.jpg',
  },
  {
    id: 'yoga',
    name: 'Yoga & Pilates',
    description:
      'Studio ngập tràn ánh sáng tự nhiên giúp cải thiện độ dẻo dai, thăng bằng và phục hồi cơ thể.',
    imageUrl: null,
    localImage: '/images/sport-yoga.jpg',
  },
  {
    id: 'badminton',
    name: 'Cầu lông & Sân trong nhà',
    description:
      'Hệ thống sân thể thao chuẩn thi đấu cùng lớp huấn luyện kỹ thuật theo cấp độ cho hội viên.',
    imageUrl: null,
    localImage: '/images/sport-court.jpg',
  },
  {
    id: 'swimming',
    name: 'Bơi lội & Aqua',
    description:
      'Hồ bơi 4 mùa dài 25 m với làn bơi tách biệt và chương trình hướng dẫn kỹ thuật chuyên sâu.',
    imageUrl: null,
    localImage: '/images/sport-swim.jpg',
  },
];

const FALLBACK_PACKAGES: PublicPackageItem[] = [
  {
    id: 'pkg-basic',
    name: 'Basic Membership',
    tagline: 'Khởi đầu thói quen tập luyện đều đặn',
    monthlyPrice: 490000,
    yearlyPrice: 4900000,
    description: 'Truy cập khu vực Gym tiêu chuẩn và chọn 1 bộ môn chính tại cơ sở đăng ký.',
    features: [
      { text: 'Sử dụng khu vực Gym & Cardio không giới hạn' },
      { text: 'Tham gia 1 bộ môn tự chọn' },
      { text: 'Đặt lịch lớp nhóm trực tuyến' },
    ],
  },
  {
    id: 'pkg-standard',
    name: 'Standard Membership',
    tagline: 'Lựa chọn phổ biến nhất của hội viên',
    monthlyPrice: 890000,
    yearlyPrice: 8900000,
    description: 'Tập luyện đa bộ môn (Gym, Yoga, Cầu lông) và chủ động đặt lớp nhóm mỗi tuần.',
    features: [
      { text: 'Truy cập đa bộ môn tại trung tâm' },
      { text: 'Ưu tiên giữ chỗ & danh sách chờ tự động' },
      { text: 'Tư vấn định hướng tập luyện cùng HLV' },
    ],
  },
  {
    id: 'pkg-premium',
    name: 'Premium All-Access',
    tagline: 'Trải nghiệm toàn diện mọi tiện ích',
    monthlyPrice: 1490000,
    yearlyPrice: 14900000,
    description: 'Toàn quyền sử dụng tất cả bộ môn, hồ bơi và toàn bộ hệ thống cơ sở SmartGym.',
    features: [
      { text: 'Không giới hạn mọi bộ môn & hồ bơi 4 mùa' },
      { text: 'Tập luyện linh hoạt tại tất cả cơ sở' },
      { text: 'Hỗ trợ gia hạn & ưu tiên dịch vụ tại quầy' },
    ],
  },
];

const FALLBACK_FACILITIES: PublicFacilityItem[] = [
  {
    id: 'fac-1',
    name: 'SmartGym Central — Quận 1',
    address: '123 Lê Lợi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
    hotline: '028-3822-1001',
  },
  {
    id: 'fac-2',
    name: 'SmartGym Campus — Thủ Đức',
    address: 'Lô E2a-7, Đường D1, Khu Công nghệ cao, TP. Thủ Đức, TP. Hồ Chí Minh',
    hotline: '028-3822-1002',
  },
];

const VALUE_PILLARS = [
  {
    icon: CalendarCheck2,
    title: 'Đặt lớp theo sĩ số thực',
    desc: 'Xem chỗ trống tức thời, xác nhận giữ suất ngay và tự động đôn danh sách chờ khi có học viên hủy.',
  },
  {
    icon: CreditCard,
    title: 'Gói tập & thanh toán minh bạch',
    desc: 'Công khai bảng giá theo tháng và theo năm, hỗ trợ thanh toán trực tuyến VNPay hoặc tại quầy lễ tân.',
  },
  {
    icon: Users,
    title: 'Đội ngũ huấn luyện viên chuyên môn',
    desc: 'Mỗi lớp học gắn đúng huấn luyện viên được chứng nhận bộ môn và lịch dạy rõ ràng theo tuần.',
  },
  {
    icon: ShieldCheck,
    title: 'Vận hành đồng bộ 4 vai trò',
    desc: 'Kết nối liền mạch giữa Hội viên, Lễ tân, Huấn luyện viên và Quản lý trung tâm trên một hệ thống.',
  },
] as const;

const FAQ_ITEMS = [
  {
    q: 'Tôi có thể đăng ký hội viên trực tuyến hay phải đến trực tiếp quầy lễ tân?',
    a: 'Bạn có thể tạo tài khoản và chọn gói tập trực tiếp trên SmartGym trong vài phút, hoặc ghé quầy lễ tân tại bất kỳ cơ sở nào để được nhân viên hỗ trợ đăng ký nhanh.',
  },
  {
    q: 'Nếu lớp nhóm tôi muốn tham gia đã đủ sĩ số thì sao?',
    a: 'Hệ thống tự động hỗ trợ danh sách chờ (Waitlist). Khi có hội viên khác hủy chỗ trước giờ học, vị trí trống sẽ tự động được giữ cho người đăng ký chờ đầu tiên.',
  },
  {
    q: 'SmartGym hỗ trợ những phương thức thanh toán nào?',
    a: 'Trung tâm hỗ trợ thanh toán trực tuyến qua cổng VNPay, chuyển khoản ngân hàng và thanh toán tiền mặt trực tiếp tại quầy lễ tân kèm hóa đơn rõ ràng.',
  },
  {
    q: 'Gói tập theo năm có ưu đãi hơn so với thanh toán từng tháng không?',
    a: 'Có. Khi chuyển đổi sang chu kỳ thanh toán theo năm ở bảng giá bên trên, bạn thường tiết kiệm được khoảng 2 tháng phí so với gia hạn lẻ hàng tháng.',
  },
] as const;

function resolveSportImage(name: string, index: number): string {
  const lower = name.toLowerCase();
  if (lower.includes('yoga') || lower.includes('pilates')) return '/images/sport-yoga.jpg';
  if (lower.includes('swim') || lower.includes('bơi') || lower.includes('aqua')) {
    return '/images/sport-swim.jpg';
  }
  if (lower.includes('badminton') || lower.includes('cầu lông') || lower.includes('bóng')) {
    return '/images/sport-court.jpg';
  }
  if (lower.includes('gym') || lower.includes('fitness')) return '/images/sport-gym.jpg';
  return FALLBACK_SPORTS[index % FALLBACK_SPORTS.length].localImage;
}

export function HomePage() {
  const { isAuthenticated, role } = useAuth();
  const [sports, setSports] = useState<PublicSportItem[]>(FALLBACK_SPORTS);
  const [packages, setPackages] = useState<PublicPackageItem[]>(FALLBACK_PACKAGES);
  const [facilities, setFacilities] = useState<PublicFacilityItem[]>(FALLBACK_FACILITIES);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    const controller = new AbortController();

    Promise.allSettled([
      apiClient.get<PublicSportItem[]>('/api/sports', { skipAuth: true, signal: controller.signal }),
      apiClient.get<PublicPackageItem[]>('/api/packages', {
        skipAuth: true,
        signal: controller.signal,
      }),
      apiClient.get<PublicFacilityItem[]>('/api/facilities', {
        skipAuth: true,
        signal: controller.signal,
      }),
    ]).then(([sportsRes, packagesRes, facilitiesRes]) => {
      if (controller.signal.aborted) {
        return;
      }

      if (sportsRes.status === 'fulfilled' && Array.isArray(sportsRes.value) && sportsRes.value.length > 0) {
        setSports(sportsRes.value.slice(0, 8));
      }
      if (
        packagesRes.status === 'fulfilled' &&
        Array.isArray(packagesRes.value) &&
        packagesRes.value.length > 0
      ) {
        setPackages(packagesRes.value.slice(0, 3));
      }
      if (
        facilitiesRes.status === 'fulfilled' &&
        Array.isArray(facilitiesRes.value) &&
        facilitiesRes.value.length > 0
      ) {
        setFacilities(facilitiesRes.value);
      }
    });

    return () => {
      controller.abort();
    };
  }, []);

  const dashboardPath = getRoleHomePath(role);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#home-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-emerald-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Chuyển đến nội dung chính
      </a>

      <SiteHeader />

      <main id="home-main">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-slate-950 pt-28 pb-20 text-white sm:pt-36 sm:pb-28">
          <img
            src="/images/hero-bg.jpg"
            alt="Không gian tập luyện hiện đại tại SmartGym"
            width={1920}
            height={1080}
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-slate-950/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/30" />

          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>Hệ thống trung tâm thể thao đa bộ môn</span>
              </div>

              <h1 className="font-display text-4xl leading-[1.12] font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Năng lượng cho mọi chuyển động.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Trải nghiệm không gian Gym, Yoga, Cầu lông và Hồ bơi đạt chuẩn. Đăng ký gói hội
                viên, đặt lịch lớp nhóm và theo dõi tiến trình tập luyện trên một nền tảng thống
                nhất.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to={isAuthenticated ? dashboardPath : '/register'}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition-colors hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  {isAuthenticated ? 'Mở bảng điều khiển' : 'Bắt đầu tập luyện ngay'}
                </Link>
                <a
                  href="#packages"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  Xem bảng giá gói tập
                </a>
              </div>

              <dl className="grid max-w-lg grid-cols-3 gap-3 pt-6 sm:gap-4">
                <div className="rounded-2xl border border-white/10 bg-slate-900/65 p-4 backdrop-blur-md">
                  <dd className="font-display text-2xl font-extrabold text-emerald-400 tabular-nums">
                    {sports.length}+
                  </dd>
                  <dt className="mt-0.5 text-xs text-slate-300">Bộ môn đào tạo</dt>
                </div>
                <div className="rounded-2xl border border-white/10 bg-slate-900/65 p-4 backdrop-blur-md">
                  <dd className="font-display text-2xl font-extrabold text-emerald-400 tabular-nums">
                    {facilities.length}
                  </dd>
                  <dt className="mt-0.5 text-xs text-slate-300">Cơ sở hoạt động</dt>
                </div>
                <div className="rounded-2xl border border-white/10 bg-slate-900/65 p-4 backdrop-blur-md">
                  <dd className="font-display text-2xl font-extrabold text-emerald-400 tabular-nums">
                    {packages.length}
                  </dd>
                  <dt className="mt-0.5 text-xs text-slate-300">Gói hội viên</dt>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Core Pillars Band */}
        <section className="border-b border-slate-200/80 bg-white py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {VALUE_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 transition-colors hover:border-emerald-300 hover:bg-white"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 font-display text-base font-bold text-slate-900">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Sports Catalog */}
        <section id="sports" className="scroll-mt-20 bg-slate-50 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-sm font-semibold text-emerald-700">Không gian tập luyện</p>
                <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
                  Các bộ môn nổi bật
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-slate-600">
                Thiết bị hiện đại kết hợp lịch lớp nhóm phân cấp rõ ràng, phù hợp từ người mới bắt
                đầu đến hội viên nâng cao.
              </p>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {sports.slice(0, 4).map((sport, index) => (
                <article
                  key={sport.id}
                  className="surface-card group overflow-hidden rounded-2xl transition-colors hover:border-emerald-300"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-slate-900">
                    <img
                      src={sport.imageUrl || resolveSportImage(sport.name, index)}
                      alt={sport.name}
                      width={600}
                      height={450}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />
                    <h3 className="absolute right-4 bottom-3.5 left-4 font-display text-lg font-bold text-white">
                      {sport.name}
                    </h3>
                  </div>
                  <div className="p-5">
                    <p className="line-clamp-3 text-sm leading-relaxed text-slate-600">
                      {sport.description ||
                        'Chương trình tập luyện bài bản cùng huấn luyện viên chuyên môn tại SmartGym.'}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Membership Packages with Interactive Billing Cycle Toggle */}
        <section id="packages" className="scroll-mt-20 bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-semibold text-emerald-700">Bảng giá minh bạch</p>
              <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
                Gói hội viên linh hoạt
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Chọn chu kỳ thanh toán phù hợp với mục tiêu tập luyện của bạn — không chi phí ẩn.
              </p>

              <div
                role="group"
                aria-label="Chọn chu kỳ thanh toán"
                className="mt-6 inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1"
              >
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  aria-pressed={billingCycle === 'monthly'}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    billingCycle === 'monthly'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Theo tháng
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('yearly')}
                  aria-pressed={billingCycle === 'yearly'}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    billingCycle === 'yearly'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>Theo năm</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                    Tiết kiệm
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {packages.map((pkg, idx) => {
                const highlighted = packages.length >= 3 ? idx === 1 : idx === 0;
                const hasMonthly = pkg.monthlyPrice !== null && pkg.monthlyPrice > 0;
                const hasYearly = pkg.yearlyPrice !== null && pkg.yearlyPrice > 0;

                const showYearlyAsPrimary =
                  (billingCycle === 'yearly' && hasYearly) || (!hasMonthly && hasYearly);
                const primaryPrice = showYearlyAsPrimary ? pkg.yearlyPrice : pkg.monthlyPrice;
                const primarySuffix = showYearlyAsPrimary ? '/ năm' : '/ tháng';

                const secondaryHint =
                  billingCycle === 'monthly' && hasMonthly && hasYearly
                    ? `Hoặc ${formatVnd(pkg.yearlyPrice)} / năm`
                    : billingCycle === 'yearly' && hasMonthly && hasYearly
                      ? `Tương đương ${formatVnd(Math.round((pkg.yearlyPrice ?? 0) / 12))} / tháng`
                      : null;

                return (
                  <article
                    key={pkg.id}
                    className={`flex flex-col justify-between rounded-2xl border p-6 sm:p-7 ${
                      highlighted
                        ? 'border-emerald-500 bg-slate-900 text-white shadow-xl shadow-slate-900/15'
                        : 'border-slate-200 bg-slate-50/70 text-slate-900'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-lg font-bold">{pkg.name}</h3>
                        {highlighted ? (
                          <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-bold text-slate-950">
                            Phổ biến nhất
                          </span>
                        ) : null}
                      </div>

                      {pkg.tagline ? (
                        <p
                          className={`mt-1 text-xs font-medium ${
                            highlighted ? 'text-emerald-300' : 'text-emerald-700'
                          }`}
                        >
                          {pkg.tagline}
                        </p>
                      ) : null}

                      <div className="mt-5 flex items-baseline gap-1.5">
                        {primaryPrice !== null && primaryPrice > 0 ? (
                          <>
                            <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums">
                              {formatVnd(primaryPrice)}
                            </span>
                            <span
                              className={`text-xs ${
                                highlighted ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              {primarySuffix}
                            </span>
                          </>
                        ) : (
                          <span className="font-display text-2xl font-extrabold">Liên hệ</span>
                        )}
                      </div>

                      {secondaryHint ? (
                        <p
                          className={`mt-1 text-xs tabular-nums ${
                            highlighted ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          {secondaryHint}
                        </p>
                      ) : null}

                      {pkg.description ? (
                        <p
                          className={`mt-4 text-sm leading-relaxed ${
                            highlighted ? 'text-slate-300' : 'text-slate-600'
                          }`}
                        >
                          {pkg.description}
                        </p>
                      ) : null}

                      {pkg.features && pkg.features.length > 0 ? (
                        <ul
                          className={`mt-5 space-y-2.5 border-t pt-5 text-sm ${
                            highlighted ? 'border-slate-800 text-slate-200' : 'border-slate-200 text-slate-700'
                          }`}
                        >
                          {pkg.features.slice(0, 5).map((feat, featIdx) => (
                            <li key={feat.id ?? featIdx} className="flex items-start gap-2.5">
                              <Check
                                className={`mt-0.5 h-4 w-4 shrink-0 ${
                                  highlighted ? 'text-emerald-400' : 'text-emerald-600'
                                }`}
                                aria-hidden="true"
                              />
                              <span>{feat.text}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>

                    <Link
                      to={isAuthenticated ? '/memberships' : '/register'}
                      className={`mt-7 flex min-h-11 items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 ${
                        highlighted
                          ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 focus-visible:ring-offset-slate-900'
                          : 'bg-slate-900 text-white hover:bg-emerald-700'
                      }`}
                    >
                      Chọn gói này
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Facilities */}
        <section
          id="facilities"
          className="scroll-mt-20 border-t border-slate-200/80 bg-slate-50 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <p className="text-sm font-semibold text-emerald-700">Hệ thống cơ sở</p>
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900">
                  Không gian chuẩn quốc tế gần bạn
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  Tất cả cơ sở SmartGym đều đồng bộ thẻ hội viên, lịch lớp học nhóm và hỗ trợ trực
                  tiếp tại quầy lễ tân mỗi ngày từ 06:00 đến 22:00.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
                {facilities.map((fac) => (
                  <article
                    key={fac.id}
                    className="surface-card flex flex-col justify-between rounded-2xl p-6 transition-colors hover:border-emerald-300"
                  >
                    <div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                        <Building2 className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                        {fac.name}
                      </h3>
                      <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-slate-600">
                        <MapPin
                          className="mt-1 h-4 w-4 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                        <span>{fac.address}</span>
                      </p>
                    </div>
                    {fac.hotline ? (
                      <p className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-3.5 text-xs font-semibold text-slate-700 tabular-nums">
                        <Phone className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Hotline: {fac.hotline}</span>
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Accordion */}
        <section id="faq" className="scroll-mt-20 border-t border-slate-200/80 bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-sm font-semibold text-emerald-700">Giải đáp nhanh</p>
              <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
                Câu hỏi thường gặp
              </h2>
            </div>

            <div className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.q} className="p-5">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                    >
                      <span className="font-display text-sm font-bold text-slate-900 sm:text-base">
                        {item.q}
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-emerald-600' : ''
                        }`}
                      />
                    </button>
                    {isOpen ? (
                      <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.a}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom Conversion Band */}
        <section className="bg-slate-900 py-14 text-white sm:py-16">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                Sẵn sàng bắt đầu hành trình rèn luyện cùng SmartGym?
              </h2>
              <p className="text-sm text-slate-300 sm:text-base">
                Tạo tài khoản hội viên ngay hôm nay để khám phá lịch lớp nhóm và ưu đãi gói tập mới
                nhất.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link
                to={isAuthenticated ? dashboardPath : '/register'}
                className="inline-flex min-h-11 items-center rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                {isAuthenticated ? 'Mở bảng điều khiển' : 'Đăng ký tài khoản'}
              </Link>
              {!isAuthenticated ? (
                <Link
                  to="/login"
                  className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  Đăng nhập
                </Link>
              ) : null}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
