import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Dumbbell,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { getRoleHomePath } from '@/lib/roles';
import { useAuth } from '../context/AuthContext';

interface PublicSportItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
}

interface PublicPackageItem {
  id: string;
  name: string;
  tagline: string | null;
  monthlyPrice: number | null;
  yearlyPrice: number | null;
  description: string | null;
}

interface PublicFacilityItem {
  id: string;
  name: string;
  address: string;
  hotline: string | null;
}

const FALLBACK_SPORTS: Array<PublicSportItem & { localImage: string; badge: string }> = [
  {
    id: 'gym',
    name: 'Gym & Fitness',
    description: 'Khu vực tạ tự do, máy cardio hiện đại và các lớp HIIT đốt mỡ chuyên sâu.',
    imageUrl: null,
    localImage: '/images/sport-gym.jpg',
    badge: 'Phổ biến nhất',
  },
  {
    id: 'yoga',
    name: 'Yoga & Pilates',
    description: 'Studio ngập tràn ánh sáng tự nhiên giúp cải thiện độ dẻo dai và phục hồi cơ thể.',
    imageUrl: null,
    localImage: '/images/sport-yoga.jpg',
    badge: 'Thư giãn & Core',
  },
  {
    id: 'badminton',
    name: 'Badminton & Sân trong nhà',
    description: 'Hệ thống sân thể thao tiêu chuẩn thi đấu cùng lớp huấn luyện kỹ thuật theo nhóm.',
    imageUrl: null,
    localImage: '/images/sport-court.jpg',
    badge: 'Thi đấu chuẩn',
  },
  {
    id: 'swimming',
    name: 'Swimming & Aqua',
    description: 'Hồ bơi 4 mùa dài 25m với làn bơi tách biệt và lớp kỹ thuật cho mọi trình độ.',
    imageUrl: null,
    localImage: '/images/sport-swim.jpg',
    badge: 'Hồ bơi 25m',
  },
];

const FALLBACK_PACKAGES: PublicPackageItem[] = [
  {
    id: 'pkg-basic',
    name: 'Basic Membership',
    tagline: 'Khởi đầu thói quen tập luyện',
    monthlyPrice: 490000,
    yearlyPrice: 4900000,
    description: 'Truy cập khu vực Gym cơ bản và 1 bộ môn tự chọn tại 1 cơ sở.',
  },
  {
    id: 'pkg-standard',
    name: 'Standard Membership',
    tagline: 'Phổ biến nhất cho hội viên',
    monthlyPrice: 890000,
    yearlyPrice: 8900000,
    description: 'Tập luyện đa bộ môn (Gym, Yoga, Cầu lông) và đặt lớp nhóm linh hoạt.',
  },
  {
    id: 'pkg-premium',
    name: 'Premium All-Access',
    tagline: 'Trải nghiệm toàn diện mọi cơ sở',
    monthlyPrice: 1490000,
    yearlyPrice: 14900000,
    description: 'Toàn quyền sử dụng tất cả bộ môn, hồ bơi và mọi cơ sở SmartGym.',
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

function resolveSportImage(name: string, index: number): string {
  const lower = name.toLowerCase();
  if (lower.includes('yoga') || lower.includes('pilates')) return '/images/sport-yoga.jpg';
  if (lower.includes('swim') || lower.includes('bơi') || lower.includes('aqua')) return '/images/sport-swim.jpg';
  if (lower.includes('badminton') || lower.includes('cầu lông') || lower.includes('bóng')) return '/images/sport-court.jpg';
  if (lower.includes('gym') || lower.includes('fitness')) return '/images/sport-gym.jpg';
  return FALLBACK_SPORTS[index % FALLBACK_SPORTS.length].localImage;
}

function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + '₫';
}

export function HomePage() {
  const { isAuthenticated, role, user } = useAuth();
  const [sports, setSports] = useState<PublicSportItem[]>(FALLBACK_SPORTS);
  const [packages, setPackages] = useState<PublicPackageItem[]>(FALLBACK_PACKAGES);
  const [facilities, setFacilities] = useState<PublicFacilityItem[]>(FALLBACK_FACILITIES);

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
        if (active && Array.isArray(data) && data.length > 0) setPackages(data.slice(0, 3));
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25">
              <span className="text-lg font-extrabold">SC</span>
            </div>
            <div>
              <p className="text-base font-extrabold tracking-wider text-white">SMARTGYM</p>
              <p className="text-[10px] font-bold tracking-widest text-emerald-400 uppercase">
                Sports Center OS
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
            <a href="#sports" className="transition-colors hover:text-emerald-300">
              Bộ môn
            </a>
            <a href="#packages" className="transition-colors hover:text-emerald-300">
              Gói hội viên
            </a>
            <a href="#facilities" className="transition-colors hover:text-emerald-300">
              Cơ sở tập luyện
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-md shadow-emerald-500/25 transition-colors hover:bg-emerald-400"
              >
                Vào hệ thống ({user?.fullName?.split(' ').slice(-1)[0] ?? 'Bạn'})
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-md shadow-emerald-500/25 transition-colors hover:bg-emerald-400"
                >
                  Đăng ký ngay
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <img
          src="/images/hero-bg.jpg"
          alt="SmartGym Trung tâm thể thao hiện đại"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/80 to-slate-950/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />

        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
          <div className="max-w-2xl space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-4 py-1.5 text-xs font-bold tracking-wider text-emerald-300 uppercase backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              Trung tâm Thể thao Đa bộ môn · SmartGym SCMS
            </span>

            <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-white sm:text-5xl md:text-6xl">
              Nâng tầm thể lực.
              <br />
              <span className="bg-gradient-to-r from-emerald-400 to-teal-200 bg-clip-text text-transparent">
                Vận hành chuẩn xác.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Khám phá không gian Gym, Yoga, Cầu lông và Hồ bơi 4 mùa đạt chuẩn quốc tế. Đăng ký gói
              hội viên, đặt lịch lớp nhóm và theo dõi quá trình tập luyện ngay trên một nền tảng duy
              nhất.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={isAuthenticated ? dashboardPath : '/register'}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/30 transition-all hover:bg-emerald-400"
              >
                {isAuthenticated ? 'Mở bảng điều khiển' : 'Bắt đầu tập luyện ngay'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:bg-white/20"
              >
                Đăng nhập tài khoản
              </Link>
            </div>

            <div className="grid max-w-lg grid-cols-3 gap-4 pt-6">
              {[
                { value: `${sports.length}+`, label: 'Bộ môn chuyên biệt' },
                { value: `${facilities.length}`, label: 'Cơ sở tại TP.HCM' },
                { value: '4 Vai trò', label: 'Quản trị đồng bộ' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-white/10 bg-slate-900/60 p-3.5 backdrop-blur-md"
                >
                  <p className="text-xl font-extrabold text-emerald-400">{stat.value}</p>
                  <p className="mt-0.5 text-xs text-slate-300">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Sports Section */}
      <section id="sports" className="bg-slate-50 py-16 text-slate-900 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Không gian tập luyện
              </span>
              <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
                Các bộ môn nổi bật
              </h2>
            </div>
            <p className="max-w-md text-sm text-slate-600">
              Trang thiết bị chuẩn thi đấu kết hợp cùng đội ngũ huấn luyện viên giàu kinh nghiệm.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {sports.map((sport, index) => (
              <div
                key={sport.id}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="relative h-48 overflow-hidden bg-slate-900">
                  <img
                    src={sport.imageUrl || resolveSportImage(sport.name, index)}
                    alt={sport.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                  <h3 className="absolute right-4 bottom-3 left-4 text-lg font-bold text-white">
                    {sport.name}
                  </h3>
                </div>
                <div className="p-4">
                  <p className="line-clamp-3 text-xs leading-relaxed text-slate-600">
                    {sport.description || 'Chương trình tập luyện bài bản phù hợp cho nhiều cấp độ hội viên.'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Packages Preview */}
      <section id="packages" className="bg-white py-16 text-slate-900 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
              Bảng giá minh bạch
            </span>
            <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
              Gói tập thành viên linh hoạt
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Chọn gói tập phù hợp với mục tiêu của bạn — thanh toán linh hoạt theo tháng hoặc năm.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {packages.map((pkg, idx) => {
              const highlighted = idx === 1;
              return (
                <div
                  key={pkg.id}
                  className={`flex flex-col justify-between rounded-2xl border p-6 transition-all ${
                    highlighted
                      ? 'border-emerald-500 bg-slate-900 text-white shadow-xl shadow-slate-900/15'
                      : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-emerald-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold">{pkg.name}</h3>
                      {highlighted ? (
                        <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
                          Phổ biến
                        </span>
                      ) : null}
                    </div>
                    {pkg.tagline ? (
                      <p className={`mt-1 text-xs ${highlighted ? 'text-emerald-300' : 'text-emerald-700'}`}>
                        {pkg.tagline}
                      </p>
                    ) : null}

                    <div className="mt-5 flex items-baseline gap-1">
                      {pkg.monthlyPrice !== null && pkg.monthlyPrice > 0 ? (
                        <>
                          <span className="text-3xl font-extrabold">{formatVnd(pkg.monthlyPrice)}</span>
                          <span className={`text-xs ${highlighted ? 'text-slate-400' : 'text-slate-500'}`}>
                            / tháng
                          </span>
                        </>
                      ) : pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                        <>
                          <span className="text-3xl font-extrabold">{formatVnd(pkg.yearlyPrice)}</span>
                          <span className={`text-xs ${highlighted ? 'text-slate-400' : 'text-slate-500'}`}>
                            / năm
                          </span>
                        </>
                      ) : (
                        <span className="text-2xl font-extrabold">Liên hệ</span>
                      )}
                    </div>
                    {pkg.monthlyPrice !== null &&
                    pkg.monthlyPrice > 0 &&
                    pkg.yearlyPrice !== null &&
                    pkg.yearlyPrice > 0 ? (
                      <p className={`mt-1 text-xs ${highlighted ? 'text-slate-400' : 'text-slate-500'}`}>
                        Hoặc {formatVnd(pkg.yearlyPrice)} / năm
                      </p>
                    ) : null}

                    <p
                      className={`mt-4 text-sm leading-relaxed ${
                        highlighted ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {pkg.description}
                    </p>
                  </div>

                  <Link
                    to={isAuthenticated ? '/memberships' : '/register'}
                    className={`mt-6 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                      highlighted
                        ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                        : 'bg-slate-900 text-white hover:bg-emerald-600'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Chọn gói này
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Facilities & Core Flows */}
      <section id="facilities" className="border-t border-slate-200 bg-slate-50 py-16 text-slate-900">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <span className="text-xs font-bold tracking-widest text-emerald-700 uppercase">
                Hệ thống cơ sở
              </span>
              <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
                Vận hành đồng bộ trên toàn hệ thống
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                SmartGym SCMS kết nối liền mạch từ quầy lễ tân, lịch giảng dạy huấn luyện viên đến
                trải nghiệm đặt lớp trực tuyến của hội viên.
              </p>

              <div className="grid gap-3 pt-2">
                {[
                  { icon: Users, label: 'Quản lý hội viên & gói tập minh bạch' },
                  { icon: CalendarCheck2, label: 'Đặt lớp theo sĩ số thực & danh sách chờ tự động' },
                  { icon: ShieldCheck, label: 'Phân quyền 4 vai trò chuẩn bảo mật' },
                ].map((f) => {
                  const Icon = f.icon;
                  return (
                    <div key={f.label} className="flex items-center gap-3 text-sm font-medium text-slate-700">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                        <Icon className="h-4 w-4" />
                      </span>
                      {f.label}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {facilities.map((fac) => (
                <div
                  key={fac.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-slate-900">{fac.name}</h3>
                    <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-slate-600">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{fac.address}</span>
                    </p>
                  </div>
                  {fac.hotline ? (
                    <p className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-700">
                      <Phone className="h-3.5 w-3.5 text-emerald-600" />
                      Hotline: {fac.hotline}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-slate-950 py-8 text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 text-sm font-bold text-white">
            <Dumbbell className="h-4 w-4 text-emerald-400" />
            SmartGym SCMS
          </div>
          <p className="text-xs">© {new Date().getFullYear()} Sports Center Management System · SWP391</p>
        </div>
      </footer>
    </div>
  );
}

