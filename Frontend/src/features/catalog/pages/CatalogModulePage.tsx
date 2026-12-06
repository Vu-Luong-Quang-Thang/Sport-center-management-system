import { useCallback, useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { Award, Building2, Dumbbell, ShieldCheck, Tag } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { ROLE_LABELS, STAFF_ROLES, USER_ROLES } from '@/lib/roles';
import { catalogApi } from '../api/catalogApi';
import { CoachSpecializationsSection } from '../components/CoachSpecializationsSection';
import { FacilitiesSection } from '../components/FacilitiesSection';
import { SportPricingSection } from '../components/SportPricingSection';
import { SportsSection } from '../components/SportsSection';

const CATALOG_TABS = [
  { to: '/catalog', label: 'Bộ môn thể thao', icon: Dumbbell, end: true },
  { to: '/catalog/facilities', label: 'Cơ sở & Phòng tập', icon: Building2, end: false },
  { to: '/catalog/coaches', label: 'Chuyên môn HLV', icon: Award, end: false },
  { to: '/catalog/pricing', label: 'Bảng giá theo bộ môn', icon: Tag, end: false },
] as const;

export function CatalogModulePage() {
  const { role, coachId } = useAuth();
  const isManager = role === USER_ROLES.CENTER_MANAGER;
  const isStaff = role !== null && STAFF_ROLES.includes(role);

  const [stats, setStats] = useState<{
    activeSports: number;
    activeFacilities: number;
    activeCoaches: number;
  }>({
    activeSports: 0,
    activeFacilities: 0,
    activeCoaches: 0,
  });

  const refreshSummary = useCallback(async () => {
    try {
      const [sports, facilities, coaches] = await Promise.all([
        catalogApi.getSports(false),
        catalogApi.getFacilities(false),
        catalogApi.getCoaches(false),
      ]);
      setStats({
        activeSports: sports.length,
        activeFacilities: facilities.length,
        activeCoaches: coaches.length,
      });
    } catch {
      // Section-level AlertBanners surface detailed API errors.
    }
  }, []);

  useEffect(() => {
    void refreshSummary();
  }, [refreshSummary]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-md">
        <img
          src="/images/hero-bg.jpg"
          alt="SmartGym Catalog"
          className="absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-900/90 to-slate-900/60" />

        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Flow 2 · Danh mục & Bảng giá
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              Bộ môn, Cơ sở & Chuyên môn HLV
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              {isManager
                ? 'Toàn quyền thêm, chỉnh sửa, tạm ngừng bộ môn/cơ sở, phân công chuyên môn cho huấn luyện viên và tra cứu gói tập theo bộ môn.'
                : `Chế độ tra cứu dành cho ${role ? ROLE_LABELS[role] : 'Thành viên'}: xem các bộ môn đang hoạt động, cơ sở tập luyện, đội ngũ HLV và bảng giá.`}
            </p>
          </div>

          <div className="grid shrink-0 grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 backdrop-blur-sm">
              <p className="text-lg font-extrabold text-emerald-400">{stats.activeSports}</p>
              <p className="text-[11px] text-slate-300">Bộ môn mở</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 backdrop-blur-sm">
              <p className="text-lg font-extrabold text-emerald-400">{stats.activeFacilities}</p>
              <p className="text-[11px] text-slate-300">Cơ sở mở</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 backdrop-blur-sm">
              <p className="text-lg font-extrabold text-emerald-400">{stats.activeCoaches}</p>
              <p className="text-[11px] text-slate-300">HLV hoạt động</p>
            </div>
          </div>
        </div>
      </div>

      {/* URL-synced Tab Navigation */}
      <nav
        aria-label="Danh mục trung tâm"
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs"
      >
        {CATALOG_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all sm:text-sm ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Nested Routes inside /catalog/* */}
      <Routes>
        <Route
          index
          element={<SportsSection isManager={isManager} onDataChanged={() => void refreshSummary()} />}
        />
        <Route
          path="facilities"
          element={<FacilitiesSection isManager={isManager} onDataChanged={() => void refreshSummary()} />}
        />
        <Route
          path="coaches"
          element={
            <CoachSpecializationsSection
              isManager={isManager}
              isStaff={isStaff}
              currentCoachId={coachId}
            />
          }
        />
        <Route path="pricing" element={<SportPricingSection isManager={isManager} />} />
        <Route path="*" element={<Navigate to="/catalog" replace />} />
      </Routes>
    </div>
  );
}
