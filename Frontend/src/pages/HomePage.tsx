import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarCheck2,
  Check,
  Clock,
  CreditCard,
  Dumbbell,
  MapPin,
  Menu,
  Phone,
  Receipt,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '@/features/auth';
import { apiClient } from '@/lib/apiClient';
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

interface PublicPackageBenefit {
  id?: string;
  type?: string;
  description: string;
}

interface PublicPackageItem {
  id: string;
  name: string;
  tagline: string | null;
  packageType?: string | null;
  monthlyPrice: number | null;
  yearlyPrice: number | null;
  durationDays?: number | null;
  description: string | null;
  isActive?: boolean;
  features?: Array<PublicPackageFeature | string> | null;
  benefits?: PublicPackageBenefit[] | null;
  sportIds?: string[] | null;
  sports?: Array<{ id?: string; name: string } | string> | null;
}

interface PublicFacilityItem {
  id: string;
  name: string;
  address: string;
  hotline: string | null;
}

const FALLBACK_SPORTS: Array<PublicSportItem & { localImage: string; tag: string }> = [
  {
    id: 'gym',
    name: 'Gym & Fitness',
    description:
      'Khu vực tạ tự do chuẩn thi đấu, hệ thống máy cardio thế hệ mới và các lớp HIIT đốt mỡ chuyên sâu.',
    imageUrl: null,
    localImage: '/images/sport-gym.jpg',
    tag: 'Sức mạnh & HIIT',
  },
  {
    id: 'yoga',
    name: 'Yoga & Pilates',
    description:
      'Studio thoáng đãng ngập tràn ánh sáng tự nhiên, tối ưu độ dẻo dai, hơi thở và phục hồi thể chất.',
    imageUrl: null,
    localImage: '/images/sport-yoga.jpg',
    tag: 'Cân bằng & Core',
  },
  {
    id: 'badminton',
    name: 'Cầu lông & Sân trong nhà',
    description:
      'Hệ thống sân thể thao thảm tiêu chuẩn cùng các lớp huấn luyện kỹ thuật theo nhóm linh hoạt.',
    imageUrl: null,
    localImage: '/images/sport-court.jpg',
    tag: 'Chuẩn thi đấu',
  },
  {
    id: 'swimming',
    name: 'Bơi lội & Aqua',
    description:
      'Hồ bơi 4 mùa dài 25m với làn bơi tách biệt, kiểm soát chất lượng nước và lớp kỹ thuật theo cấp độ.',
    imageUrl: null,
    localImage: '/images/sport-swim.jpg',
    tag: 'Hồ bơi 25m',
  },
];

const FALLBACK_PACKAGES: PublicPackageItem[] = [
  {
    id: 'pkg-basic',
    name: 'Basic Membership',
    tagline: 'Khởi đầu thói quen tập luyện',
    packageType: 'single_sport',
    monthlyPrice: 490000,
    yearlyPrice: 4900000,
    description: 'Truy cập khu vực Gym cơ bản và 1 bộ môn tự chọn tại 1 cơ sở SmartGym.',
    features: [
      { text: 'Truy cập khu vực Gym & Cardio tiêu chuẩn' },
      { text: 'Đặt lớp trực tuyến theo khung giờ mở' },
      { text: 'Quản lý hồ sơ & lịch sử hóa đơn số' },
    ],
  },
  {
    id: 'pkg-standard',
    name: 'Standard Membership',
    tagline: 'Lựa chọn phổ biến nhất',
    packageType: 'multi_sport',
    monthlyPrice: 890000,
    yearlyPrice: 8900000,
    description: 'Tập luyện đa bộ môn (Gym, Yoga, Cầu lông) và đặt lịch lớp nhóm không giới hạn.',
    features: [
      { text: 'Tập luyện đa bộ môn: Gym, Yoga & Cầu lông' },
      { text: 'Ưu tiên đặt lớp nhóm & danh sách chờ tự động' },
      { text: 'Thanh toán nhanh qua VNPay & gia hạn linh hoạt' },
    ],
  },
  {
    id: 'pkg-premium',
    name: 'Premium All-Access',
    tagline: 'Đặc quyền toàn hệ thống',
    packageType: 'all_access',
    monthlyPrice: 1490000,
    yearlyPrice: 14900000,
    description: 'Toàn quyền sử dụng tất cả bộ môn, hồ bơi 4 mùa và toàn bộ lớp nhóm tại SmartGym.',
    features: [
      { text: 'Toàn quyền sử dụng phòng tập, Studio và hồ bơi 4 mùa' },
      { text: 'Sử dụng không giới hạn hồ bơi 4 mùa 25m' },
      { text: 'Đặt mọi lớp nhóm chuyên sâu & hỗ trợ ưu tiên' },
    ],
  },
];

const FALLBACK_FACILITIES: PublicFacilityItem[] = [
  {
    id: 'fac-1',
    name: 'SmartGym Central — Quận 1',
    address: '123 Lê Lợi, Phường Bến Thành, Quận 1, TP.HCM',
    hotline: '028-3822-1001',
  },
  {
    id: 'fac-2',
    name: 'SmartGym Campus — Thủ Đức',
    address: 'Lô E2a-7, Đường D1, Khu CNC, TP. Thủ Đức, TP.HCM',
    hotline: '028-3822-1002',
  },
];

const HERO_PILLARS = [
  {
    icon: Dumbbell,
    title: 'Đa bộ môn chuẩn thi đấu',
    desc: 'Gym, Yoga, Cầu lông và Hồ bơi 4 mùa đồng bộ thiết bị.',
  },
  {
    icon: CalendarCheck2,
    title: 'Đặt lớp & Danh sách chờ tức thì',
    desc: 'Theo dõi sĩ số thực tế và tự động đôn chỗ khi có thay đổi.',
  },
  {
    icon: Receipt,
    title: 'Thanh toán VNPay minh bạch',
    desc: 'Hóa đơn tự động, kích hoạt gói tập nhanh và lưu biên nhận số.',
  },
];

const SYSTEM_HIGHLIGHTS = [
  {
    index: '01',
    icon: CreditCard,
    title: 'Hội viên & Gói tập linh hoạt',
    desc: 'Đăng ký tại quầy hoặc trực tuyến, gia hạn, nâng cấp và theo dõi thời hạn gói rõ ràng.',
  },
  {
    index: '02',
    icon: CalendarCheck2,
    title: 'Đặt lịch lớp nhóm chính xác',
    desc: 'Quản lý khung giờ mở lớp, sĩ số tối đa và danh sách chờ tự động theo từng bộ môn.',
  },
  {
    index: '03',
    icon: Receipt,
    title: 'Hóa đơn & Cổng VNPay',
    desc: 'Thanh toán an toàn, đối soát hóa đơn minh bạch và hỗ trợ in biên nhận ngay tại cổng.',
  },
  {
    index: '04',
    icon: ShieldCheck,
    title: 'Phân quyền 4 vai trò chuẩn',
    desc: 'Không gian chuyên biệt cho Quản lý trung tâm, Lễ tân, Huấn luyện viên và Hội viên.',
  },
];

const PACKAGE_TYPE_HIGHLIGHT: Record<string, string> = {
  single_sport: 'Tập trung chuyên sâu theo 1 bộ môn đã đăng ký',
  multi_sport: 'Linh hoạt tập luyện kết hợp nhiều bộ môn',
  all_access: 'Toàn quyền truy cập mọi bộ môn & lớp nhóm SmartGym',
  membership: 'Đặc quyền hội viên SmartGym tiêu chuẩn',
  sport: 'Gói tập luyện chuyên biệt theo bộ môn',
};

function resolveSportVisual(name: string, index: number): { image: string; tag: string } {
  const lower = name.toLowerCase();
  if (
    lower.includes('badminton') ||
    lower.includes('cầu lông') ||
    lower.includes('court') ||
    lower.includes('bóng')
  ) {
    return { image: '/images/sport-court.jpg', tag: 'CHUẨN THI ĐẤU' };
  }
  if (
    lower.includes('gym') ||
    lower.includes('fitness') ||
    lower.includes('thể hình') ||
    lower.includes('hiit')
  ) {
    return { image: '/images/sport-gym.jpg', tag: 'SỨC MẠNH & HIIT' };
  }
  if (lower.includes('swim') || lower.includes('bơi') || lower.includes('aqua')) {
    return { image: '/images/sport-swim.jpg', tag: 'HỒ BƠI 25M' };
  }
  if (lower.includes('yoga') || lower.includes('pilates')) {
    return { image: '/images/sport-yoga.jpg', tag: 'CÂN BẰNG & CORE' };
  }

  const fallback = FALLBACK_SPORTS[index % FALLBACK_SPORTS.length];
  return { image: fallback.localImage, tag: fallback.tag.toUpperCase() };
}

function resolvePackageHighlights(
  pkg: PublicPackageItem,
  sportsCatalog: PublicSportItem[],
): string[] {
  const featureTexts = (pkg.features ?? [])
    .map((item) => (typeof item === 'string' ? item.trim() : item.text?.trim() ?? ''))
    .filter(Boolean);
  if (featureTexts.length > 0) {
    return Array.from(new Set(featureTexts)).slice(0, 5);
  }

  const benefitTexts = (pkg.benefits ?? [])
    .map((item) => item.description?.trim() ?? '')
    .filter(Boolean);
  if (benefitTexts.length > 0) {
    return Array.from(new Set(benefitTexts)).slice(0, 5);
  }

  const derived: string[] = [];

  const typeKey = pkg.packageType?.toLowerCase() ?? '';
  if (typeKey && PACKAGE_TYPE_HIGHLIGHT[typeKey]) {
    derived.push(PACKAGE_TYPE_HIGHLIGHT[typeKey]);
  }

  const sportNames = (pkg.sports ?? [])
    .map((item) => (typeof item === 'string' ? item.trim() : item.name?.trim() ?? ''))
    .filter(Boolean);
  if (sportNames.length > 0) {
    derived.push(`Bao gồm bộ môn: ${sportNames.join(', ')}`);
  } else if (pkg.sportIds && pkg.sportIds.length > 0) {
    const matchedNames = pkg.sportIds
      .map((id) => sportsCatalog.find((s) => s.id === id)?.name)
      .filter((name): name is string => Boolean(name));
    if (matchedNames.length > 0) {
      derived.push(`Bao gồm bộ môn: ${matchedNames.join(', ')}`);
    } else {
      derived.push(`Áp dụng cho ${pkg.sportIds.length} bộ môn trong gói`);
    }
  }

  if (pkg.durationDays && pkg.durationDays > 0) {
    derived.push(`Thời hạn hiệu lực ${pkg.durationDays} ngày cho mỗi chu kỳ`);
  } else if (
    pkg.monthlyPrice !== null &&
    pkg.monthlyPrice > 0 &&
    pkg.yearlyPrice !== null &&
    pkg.yearlyPrice > 0
  ) {
    derived.push('Hỗ trợ linh hoạt cả chu kỳ hàng tháng và hàng năm');
  } else if (pkg.monthlyPrice !== null && pkg.monthlyPrice > 0) {
    derived.push('Chu kỳ thanh toán linh hoạt theo tháng');
  } else if (pkg.yearlyPrice !== null && pkg.yearlyPrice > 0) {
    derived.push('Chu kỳ trọn gói tiết kiệm theo năm');
  }

  if (derived.length < 3) {
    derived.push('Đặt lịch lớp nhóm trực tuyến & thanh toán VNPay minh bạch');
  }

  return Array.from(new Set(derived)).slice(0, 4);
}

function resolveFeaturedPackageId(packageList: PublicPackageItem[]): string | null {
  if (packageList.length === 0) return null;

  const allAccessMatch = packageList.find((pkg) => {
    const type = pkg.packageType?.toLowerCase() ?? '';
    const name = pkg.name.toLowerCase();
    return (
      type === 'all_access' ||
      name.includes('premium') ||
      name.includes('all-access') ||
      name.includes('toàn diện')
    );
  });
  if (allAccessMatch) return allAccessMatch.id;

  if (packageList.length >= 3) {
    return packageList[Math.floor(packageList.length / 2)].id;
  }

  const highestPriced = [...packageList].sort(
    (a, b) => (b.monthlyPrice ?? b.yearlyPrice ?? 0) - (a.monthlyPrice ?? a.yearlyPrice ?? 0),
  )[0];
  return highestPriced?.id ?? packageList[0].id;
}

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)}₫`;
}

export function HomePage() {
  const { isAuthenticated, role, user } = useAuth();
  const [sports, setSports] = useState<PublicSportItem[]>(FALLBACK_SPORTS);
  const [packages, setPackages] = useState<PublicPackageItem[]>(FALLBACK_PACKAGES);
  const [facilities, setFacilities] = useState<PublicFacilityItem[]>(FALLBACK_FACILITIES);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;

    apiClient
      .get<PublicSportItem[]>('/api/sports', { skipAuth: true })
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) setSports(data.slice(0, 4));
      })
      .catch(() => undefined);

    apiClient
      .get<PublicPackageItem[]>('/api/packages', { skipAuth: true })
      .then((data) => {
        if (!active || !Array.isArray(data)) return;
        const activePackages = data.filter((item) => item.isActive !== false);
        if (activePackages.length > 0) setPackages(activePackages.slice(0, 3));
      })
      .catch(() => undefined);

    apiClient
      .get<PublicFacilityItem[]>('/api/facilities', { skipAuth: true })
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) setFacilities(data);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const dashboardPath = getRoleHomePath(role);
  const displaySports = sports.slice(0, 4);
  const displayPackages = packages.filter((pkg) => pkg.isActive !== false).slice(0, 3);
  const featuredPackageId = resolveFeaturedPackageId(displayPackages);
  const packagesGridClass =
    displayPackages.length === 1
      ? 'mx-auto mt-12 grid max-w-md grid-cols-1 gap-6'
      : displayPackages.length === 2
        ? 'mx-auto mt-12 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2'
        : 'mt-12 grid grid-cols-1 gap-6 md:grid-cols-3';

  return (
    <div data-portal="member" className="min-h-screen bg-[#EBE8E0] text-[#0A0806]">
      {/* =====================================================================
          HERO — Full-bleed dark athletic canvas with overlaid transparent nav
         ===================================================================== */}
      <section className="relative flex min-h-[92vh] flex-col justify-between overflow-hidden bg-[#0A0806] text-white">
        <img
          src="/images/hero-bg.jpg"
          alt="Không gian tập luyện thể thao SmartGym"
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A0806] via-[#0A0806]/80 to-[#0A0806]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0806] via-transparent to-[#0A0806]/55" />

        {/* Overlaid Transparent Topbar */}
        <header className="relative z-20 border-b border-white/20 bg-[#0A0806]/35 backdrop-blur-xs">
          <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-2 px-3 sm:h-[76px] sm:gap-4 sm:px-6 lg:px-8">
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((open) => !open)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border border-white/25 bg-white/5 text-white transition-colors hover:border-[#D6FF68] hover:text-[#D6FF68] md:hidden"
                aria-label={mobileMenuOpen ? 'Đóng menu trang chủ' : 'Mở menu trang chủ'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>

              <Link to="/" className="flex shrink-0 items-center gap-2 sm:gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] bg-[#D6FF68] text-[#0A0806] sm:h-10 sm:w-10">
                  <Dumbbell className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </div>
                <div className="leading-none">
                  <p className="font-display text-lg font-extrabold tracking-wider whitespace-nowrap text-white uppercase sm:text-xl">
                    SMARTGYM
                  </p>
                  <p className="mt-0.5 text-[9px] font-bold tracking-[0.18em] whitespace-nowrap text-[#D6FF68] uppercase sm:text-[10px] sm:tracking-[0.2em]">
                    Sports Center
                  </p>
                </div>
              </Link>
            </div>

            <nav
              className="hidden items-center gap-8 text-xs font-bold tracking-[0.16em] text-white/85 uppercase md:flex"
              aria-label="Điều hướng trang chủ"
            >
              <a href="#sports" className="whitespace-nowrap transition-colors hover:text-[#D6FF68]">
                Bộ môn
              </a>
              <a
                href="#facilities"
                className="whitespace-nowrap transition-colors hover:text-[#D6FF68]"
              >
                Cơ sở & Vận hành
              </a>
              <a
                href="#packages"
                className="whitespace-nowrap transition-colors hover:text-[#D6FF68]"
              >
                Gói hội viên
              </a>
            </nav>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              {isAuthenticated ? (
                <Link
                  to={dashboardPath}
                  className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#D6FF68] px-3 py-2 text-[11px] font-extrabold tracking-wider whitespace-nowrap text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] sm:gap-2 sm:px-4 sm:py-2.5 sm:text-xs"
                >
                  <span>Vào hệ thống ({user?.fullName?.split(' ').slice(-1)[0] ?? 'Bạn'})</span>
                  <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="hidden rounded-[2px] border border-white/30 bg-white/5 px-4 py-2.5 text-xs font-bold tracking-wider whitespace-nowrap text-white uppercase transition-colors hover:border-white hover:bg-white/10 sm:inline-flex"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-1 rounded-[2px] bg-[#D6FF68] px-2.5 py-2 text-[11px] font-extrabold tracking-wider whitespace-nowrap text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248] sm:gap-1.5 sm:px-4 sm:py-2.5 sm:text-xs"
                  >
                    <span>Đăng ký</span>
                    <span className="hidden sm:inline">ngay</span>
                  </Link>
                </>
              )}
            </div>
          </div>

          {mobileMenuOpen ? (
            <nav
              aria-label="Menu trang chủ di động"
              className="border-t border-white/15 bg-[#0A0806]/95 px-4 py-3 backdrop-blur-md md:hidden"
            >
              <div className="flex flex-col gap-1 text-xs font-bold tracking-[0.14em] text-white/90 uppercase">
                <a
                  href="#sports"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-[2px] px-3 py-2.5 transition-colors hover:bg-white/10 hover:text-[#D6FF68]"
                >
                  Bộ môn
                </a>
                <a
                  href="#facilities"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-[2px] px-3 py-2.5 transition-colors hover:bg-white/10 hover:text-[#D6FF68]"
                >
                  Cơ sở &amp; Vận hành
                </a>
                <a
                  href="#packages"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-[2px] px-3 py-2.5 transition-colors hover:bg-white/10 hover:text-[#D6FF68]"
                >
                  Gói hội viên
                </a>
                {!isAuthenticated ? (
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="mt-1 rounded-[2px] border border-white/25 bg-white/5 px-3 py-2.5 text-center text-white transition-colors hover:border-[#D6FF68] hover:text-[#D6FF68]"
                  >
                    Đăng nhập tài khoản
                  </Link>
                ) : null}
              </div>
            </nav>
          ) : null}
        </header>

        {/* Hero Editorial Content */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 md:py-24 lg:px-8">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2.5 border-l-2 border-[#D6FF68] pl-3 text-xs font-bold tracking-[0.2em] text-[#D6FF68] uppercase">
              <span>Trung tâm Thể thao Đa bộ môn · SmartGym SCMS</span>
            </div>

            <h1 className="font-editorial text-5xl leading-[0.98] tracking-tight text-white uppercase sm:text-7xl lg:text-[82px]">
              Rèn luyện bền bỉ.
              <br />
              <span className="text-[#D6FF68]">Vượt mọi giới hạn.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
              Không gian Gym, Yoga, Cầu lông và Hồ bơi 4 mùa chuẩn thi đấu. Đăng ký gói hội viên,
              đặt lịch lớp nhóm, thanh toán trực tuyến qua VNPay và quản lý tiến trình trên một hệ
              thống thống nhất.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={isAuthenticated ? dashboardPath : '/register'}
                className="inline-flex items-center gap-2 rounded-[2px] bg-[#D6FF68] px-7 py-4 text-xs font-extrabold tracking-[0.14em] text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248]"
              >
                <span>{isAuthenticated ? 'Mở bảng điều khiển' : 'Bắt đầu tập luyện ngay'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#packages"
                className="inline-flex items-center gap-2 rounded-[2px] border border-white/35 bg-black/35 px-7 py-4 text-xs font-bold tracking-[0.14em] text-white uppercase backdrop-blur-xs transition-colors hover:border-[#D6FF68] hover:text-[#D6FF68]"
              >
                <span>Xem bảng giá gói tập</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        {/* Bottom 3-Column Hero Value Strip */}
        <div className="relative z-10 border-t border-white/20 bg-[#0A0806]/80 backdrop-blur-xs">
          <div className="mx-auto grid max-w-7xl divide-y divide-white/15 md:grid-cols-3 md:divide-x md:divide-y-0">
            {HERO_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title} className="flex items-start gap-4 px-6 py-6 lg:px-8">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] border border-[#D6FF68]/40 bg-[#D6FF68]/10 text-[#D6FF68]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold tracking-wide text-white uppercase">
                      {pillar.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-white/65">{pillar.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 1 (#EBE8E0) — 01–04 Sports & Classes Checkerboard Grid
         ===================================================================== */}
      <section id="sports" className="bg-[#EBE8E0] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 border-b border-[#0A0806]/15 pb-8 md:flex-row md:items-end">
            <div className="space-y-2">
              <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#3F6212] uppercase">
                01 / Không gian tập luyện
              </p>
              <h2 className="font-editorial text-4xl leading-none tracking-tight text-[#0A0806] uppercase sm:text-5xl">
                Bộ môn &amp; Lớp học chuyên biệt
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#3A3631]">
              Mỗi bộ môn được đầu tư khu vực tách biệt cùng lịch lớp nhóm đa khung giờ, dễ dàng tra
              cứu sĩ số và giữ chỗ trực tuyến.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-0 border border-[#0A0806]/15 lg:grid-cols-2">
            {displaySports.map((sport, idx) => {
              const numberLabel = String(idx + 1).padStart(2, '0');
              const isSecondRow = idx >= 2;
              const isCharcoal = idx === 1 || idx === 2;
              const visual = resolveSportVisual(sport.name, idx);
              const imageUrl = sport.imageUrl?.trim() || visual.image;

              return (
                <div key={sport.id} className="grid grid-cols-1 lg:grid-cols-2">
                  <div
                    className={`group relative aspect-[4/3] min-h-[240px] w-full overflow-hidden bg-[#0A0806] lg:aspect-auto lg:h-full lg:min-h-[300px] ${
                      isSecondRow ? 'lg:order-2' : ''
                    }`}
                  >
                    <img
                      src={imageUrl}
                      alt={sport.name}
                      onError={(event) => {
                        const img = event.currentTarget;
                        if (img.dataset.fallbackApplied) return;
                        img.dataset.fallbackApplied = '1';
                        img.src = visual.image;
                      }}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0806]/70 via-transparent to-transparent" />
                    <span className="absolute bottom-3 left-3 rounded-[2px] bg-[#0A0806]/85 px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-[#D6FF68] uppercase">
                      {visual.tag}
                    </span>
                  </div>

                  <div
                    className={`flex h-full min-h-[260px] flex-col justify-between p-6 text-white lg:min-h-[300px] lg:p-7 ${
                      isCharcoal ? 'bg-[#443F3A]' : 'bg-[#0A0806]'
                    } ${isSecondRow ? 'lg:order-1' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-editorial text-outline-lime text-5xl leading-none tracking-tight select-none">
                        {numberLabel}
                      </span>
                      <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-white/50 uppercase">
                        SMARTGYM
                      </span>
                    </div>

                    <div className="mt-6 space-y-2.5">
                      <h3 className="font-display text-2xl font-extrabold tracking-wide text-white uppercase">
                        {sport.name}
                      </h3>
                      <p className="line-clamp-3 text-xs leading-relaxed text-white/75">
                        {sport.description ||
                          'Chương trình huấn luyện bài bản theo từng cấp độ, sẵn sàng đăng ký lớp trực tuyến.'}
                      </p>
                      <Link
                        to={isAuthenticated ? '/bookings' : '/register'}
                        className="inline-flex items-center gap-1.5 pt-2 text-[11px] font-bold tracking-[0.15em] text-[#D6FF68] uppercase transition-opacity hover:opacity-80"
                      >
                        <span>{isAuthenticated ? 'Xem lịch lớp' : 'Đăng ký tập thử'}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 2 (#E2DED4) — 2×2 Facilities & Operational Highlights Split
         ===================================================================== */}
      <section id="facilities" className="border-y border-[#0A0806]/10 bg-[#E2DED4] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12">
            {/* Left: 2×2 Operational Pillars */}
            <div className="space-y-6 lg:col-span-7">
              <div className="space-y-2">
                <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#3F6212] uppercase">
                  02 / Hệ thống quản trị đồng bộ
                </p>
                <h2 className="font-editorial text-4xl leading-none tracking-tight text-[#0A0806] uppercase sm:text-5xl">
                  Trải nghiệm mượt mà từ quầy đến phòng tập
                </h2>
                <p className="max-w-xl pt-1 text-sm leading-relaxed text-[#3A3631]">
                  SmartGym SCMS kết nối trực tiếp hồ sơ hội viên, lịch mở lớp của huấn luyện viên và
                  cổng thanh toán VNPay mà không cần thủ tục giấy tờ rườm rà.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {SYSTEM_HIGHLIGHTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.index}
                      className="flex flex-col justify-between rounded-[2px] border border-[#0A0806]/15 bg-white p-5 transition-colors hover:border-[#0A0806]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-[2px] bg-[#0A0806] text-[#D6FF68]">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <span className="font-mono text-xs font-bold text-[#5F5A52]">
                          {item.index}
                        </span>
                      </div>
                      <div className="mt-4 space-y-1.5">
                        <h3 className="text-sm font-extrabold tracking-tight text-[#0A0806]">
                          {item.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#3A3631]">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Live Hydrated Facilities */}
            <div className="flex flex-col justify-between gap-5 lg:col-span-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#0A0806]/15 pb-3">
                  <p className="font-mono text-xs font-bold tracking-[0.16em] text-[#0A0806] uppercase">
                    Cơ sở đang hoạt động ({facilities.length})
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3F6212]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    05:30 – 22:00
                  </span>
                </div>

                <div className="grid gap-4">
                  {facilities.map((fac, idx) => (
                    <div
                      key={fac.id}
                      className={`rounded-[2px] border p-5 ${
                        idx === 0
                          ? 'border-[#0A0806] bg-[#0A0806] text-white'
                          : 'border-[#0A0806]/15 bg-white text-[#0A0806]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] ${
                              idx === 0
                                ? 'bg-[#D6FF68] text-[#0A0806]'
                                : 'bg-[#EBE8E0] text-[#0A0806]'
                            }`}
                          >
                            <Building2 className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <h3 className="text-base font-extrabold tracking-tight">{fac.name}</h3>
                        </div>
                      </div>

                      <p
                        className={`mt-3 flex items-start gap-2 text-xs leading-relaxed ${
                          idx === 0 ? 'text-white/75' : 'text-[#3A3631]'
                        }`}
                      >
                        <MapPin
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            idx === 0 ? 'text-[#D6FF68]' : 'text-[#3F6212]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{fac.address}</span>
                      </p>

                      {fac.hotline ? (
                        <p
                          className={`mt-3 flex items-center gap-2 border-t pt-3 font-mono text-xs font-semibold tabular-nums ${
                            idx === 0
                              ? 'border-white/15 text-[#D6FF68]'
                              : 'border-[#0A0806]/10 text-[#0A0806]'
                          }`}
                        >
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hotline: {fac.hotline}</span>
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[2px] border border-[#0A0806] bg-[#443F3A] p-6 text-white">
                <p className="font-mono text-[11px] font-bold tracking-[0.16em] text-[#D6FF68] uppercase">
                  Sẵn sàng bắt đầu?
                </p>
                <h3 className="font-display mt-1.5 text-2xl font-extrabold tracking-wide uppercase">
                  Kích hoạt tài khoản hội viên trong 1 phút
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                  Đăng ký trực tuyến ngay để chọn gói tập phù hợp và đặt chỗ lớp học đầu tiên của
                  bạn.
                </p>
                <Link
                  to={isAuthenticated ? dashboardPath : '/register'}
                  className="mt-5 inline-flex items-center gap-2 rounded-[2px] bg-[#D6FF68] px-5 py-3 text-xs font-extrabold tracking-[0.14em] text-[#0A0806] uppercase transition-colors hover:bg-[#C4F248]"
                >
                  <span>{isAuthenticated ? 'Mở cổng hội viên' : 'Đăng ký ngay'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 3 (#EBE8E0) — 3-Column Membership Pricing Grid
         ===================================================================== */}
      <section id="packages" className="bg-[#EBE8E0] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[#0A0806]/15 pb-8 md:flex-row md:items-end">
            <div className="space-y-2">
              <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#3F6212] uppercase">
                03 / Bảng giá minh bạch
              </p>
              <h2 className="font-editorial text-4xl leading-none tracking-tight text-[#0A0806] uppercase sm:text-5xl">
                Gói hội viên linh hoạt
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#3A3631]">
              Không phí ẩn. Linh hoạt chọn chu kỳ theo tháng hoặc năm, hỗ trợ thanh toán trực tiếp
              tại quầy lễ tân hoặc qua VNPay.
            </p>
          </div>

          <div className={packagesGridClass}>
            {displayPackages.map((pkg) => {
              const isRecommended = featuredPackageId !== null && pkg.id === featuredPackageId;
              const perks = resolvePackageHighlights(pkg, sports);

              return (
                <div
                  key={pkg.id}
                  className={`flex flex-col justify-between rounded-[2px] border p-7 transition-transform duration-200 hover:-translate-y-1 sm:p-8 ${
                    isRecommended
                      ? 'border-[#0A0806] bg-[#0A0806] text-white shadow-xl'
                      : 'border-[#0A0806]/15 bg-white text-[#0A0806]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-2xl font-extrabold tracking-wide uppercase">
                          {pkg.name}
                        </h3>
                        {pkg.tagline ? (
                          <p
                            className={`mt-1 text-xs font-semibold ${
                              isRecommended ? 'text-[#D6FF68]' : 'text-[#3F6212]'
                            }`}
                          >
                            {pkg.tagline}
                          </p>
                        ) : null}
                      </div>

                      {isRecommended ? (
                        <span className="shrink-0 rounded-[2px] bg-[#D6FF68] px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-[#0A0806] uppercase">
                          Phổ biến
                        </span>
                      ) : null}
                    </div>

                    <div
                      className={`mt-6 border-y py-5 ${
                        isRecommended ? 'border-white/15' : 'border-[#0A0806]/10'
                      }`}
                    >
                      <div className="flex items-baseline gap-1.5">
                        {pkg.monthlyPrice !== null && pkg.monthlyPrice > 0 ? (
                          <>
                            <span className="font-editorial text-4xl tracking-tight tabular-nums sm:text-5xl">
                              {formatVnd(pkg.monthlyPrice)}
                            </span>
                            <span
                              className={`text-xs font-semibold uppercase ${
                                isRecommended ? 'text-white/60' : 'text-[#5F5A52]'
                              }`}
                            >
                              / tháng
                            </span>
                          </>
                        ) : pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                          <>
                            <span className="font-editorial text-4xl tracking-tight tabular-nums sm:text-5xl">
                              {formatVnd(pkg.yearlyPrice)}
                            </span>
                            <span
                              className={`text-xs font-semibold uppercase ${
                                isRecommended ? 'text-white/60' : 'text-[#5F5A52]'
                              }`}
                            >
                              / năm
                            </span>
                          </>
                        ) : (
                          <span className="font-editorial text-4xl uppercase">Liên hệ</span>
                        )}
                      </div>

                      {pkg.monthlyPrice !== null &&
                      pkg.monthlyPrice > 0 &&
                      pkg.yearlyPrice !== null &&
                      pkg.yearlyPrice > 0 ? (
                        <p
                          className={`mt-1.5 font-mono text-xs tabular-nums ${
                            isRecommended ? 'text-white/65' : 'text-[#5F5A52]'
                          }`}
                        >
                          Tiết kiệm hơn: {formatVnd(pkg.yearlyPrice)} / năm
                        </p>
                      ) : null}
                    </div>

                    {pkg.description ? (
                      <p
                        className={`mt-5 text-sm leading-relaxed ${
                          isRecommended ? 'text-white/80' : 'text-[#3A3631]'
                        }`}
                      >
                        {pkg.description}
                      </p>
                    ) : null}

                    <ul className="mt-5 space-y-2.5">
                      {perks.map((perk) => (
                        <li key={perk} className="flex items-start gap-2.5 text-xs leading-relaxed">
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] ${
                              isRecommended
                                ? 'bg-[#D6FF68] text-[#0A0806]'
                                : 'bg-[#0A0806] text-[#D6FF68]'
                            }`}
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                          </span>
                          <span className={isRecommended ? 'text-white/85' : 'text-[#3A3631]'}>
                            {perk}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={isAuthenticated ? '/memberships' : '/register'}
                    className={`mt-8 flex w-full items-center justify-center gap-2 rounded-[2px] px-5 py-3.5 text-xs font-extrabold tracking-[0.14em] uppercase transition-colors ${
                      isRecommended
                        ? 'bg-[#D6FF68] text-[#0A0806] hover:bg-[#C4F248]'
                        : 'bg-[#0A0806] text-white hover:bg-[#443F3A]'
                    }`}
                  >
                    <span>Chọn gói này</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          COMPACT DARK FOOTER (#0A0806) — Strictly In-Scope (No Newsletter/Blog)
         ===================================================================== */}
      <footer className="border-t border-white/10 bg-[#0A0806] text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-[#D6FF68] text-[#0A0806]">
                  <Dumbbell className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="font-display text-xl font-extrabold tracking-wider uppercase">
                  SMARTGYM
                </span>
              </div>
              <p className="text-xs leading-relaxed text-white/65">
                Hệ thống trung tâm thể thao đa bộ môn và nền tảng quản trị vận hành chuẩn hóa
                SCMS.
              </p>
            </div>

            <div className="space-y-3">
              <p className="font-mono text-[11px] font-bold tracking-[0.18em] text-[#D6FF68] uppercase">
                Khám phá
              </p>
              <ul className="space-y-2 text-xs text-white/75">
                <li>
                  <a href="#sports" className="transition-colors hover:text-[#D6FF68]">
                    Bộ môn &amp; Lớp học
                  </a>
                </li>
                <li>
                  <a href="#facilities" className="transition-colors hover:text-[#D6FF68]">
                    Hệ thống cơ sở
                  </a>
                </li>
                <li>
                  <a href="#packages" className="transition-colors hover:text-[#D6FF68]">
                    Gói hội viên
                  </a>
                </li>
                <li>
                  <Link to="/login" className="transition-colors hover:text-[#D6FF68]">
                    Đăng nhập hệ thống
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="font-mono text-[11px] font-bold tracking-[0.18em] text-[#D6FF68] uppercase">
                Giờ mở cửa
              </p>
              <ul className="space-y-2 text-xs text-white/75 tabular-nums">
                <li className="flex justify-between gap-4">
                  <span className="text-white/55">Thứ 2 – Thứ 6</span>
                  <span className="font-semibold text-white">05:30 – 22:00</span>
                </li>
                <li className="flex justify-between gap-4">
                  <span className="text-white/55">Thứ 7 – Chủ nhật</span>
                  <span className="font-semibold text-white">06:00 – 21:30</span>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="font-mono text-[11px] font-bold tracking-[0.18em] text-[#D6FF68] uppercase">
                Liên hệ quầy lễ tân
              </p>
              <div className="space-y-2 text-xs text-white/75">
                {facilities.slice(0, 2).map((fac) => (
                  <p key={fac.id} className="leading-relaxed">
                    <span className="font-semibold text-white">{fac.name}</span>
                    {fac.hotline ? (
                      <span className="block font-mono text-[#D6FF68] tabular-nums">
                        {fac.hotline}
                      </span>
                    ) : null}
                  </p>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/50 sm:flex-row">
            <p>© {new Date().getFullYear()} SmartGym SCMS · Sports Center Management System</p>
            <p className="font-mono text-[11px] uppercase">
              SmartGym · Quản lý Trung tâm Thể thao
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
