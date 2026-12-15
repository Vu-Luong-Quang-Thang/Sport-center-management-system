import { useCallback, useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { Award, Building2, DoorOpen, Dumbbell, Tag } from 'lucide-react';
import { PageHeader, StatCard, StatusBadge } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { ROLE_LABELS, STAFF_ROLES, USER_ROLES } from '@/lib/roles';
import { catalogApi } from '../api/catalogApi';
import { CoachSpecializationsSection } from '../components/CoachSpecializationsSection';
import { FacilitiesSection } from '../components/FacilitiesSection';
import { RoomsSection } from '../components/RoomsSection';
import { SportPricingSection } from '../components/SportPricingSection';
import { SportsSection } from '../components/SportsSection';

const CATALOG_TABS = [
  { to: '/catalog', label: 'Cơ sở', icon: Building2, end: true },
  { to: '/catalog/rooms', label: 'Phòng tập', icon: DoorOpen, end: false },
  { to: '/catalog/sports', label: 'Bộ môn thể thao', icon: Dumbbell, end: false },
  { to: '/catalog/coaches', label: 'HLV (Cơ sở & Chuyên môn)', icon: Award, end: false },
  { to: '/catalog/pricing', label: 'Bảng giá theo bộ môn', icon: Tag, end: false },
] as const;

export function CatalogModulePage() {
  const { role, coachId } = useAuth();
  const isManager = role === USER_ROLES.CENTER_MANAGER;
  const isCoach = role === USER_ROLES.COACH;
  const isMember = role === USER_ROLES.MEMBER;
  const isStaff = role !== null && STAFF_ROLES.includes(role);
  const visibleTabs = isCoach
    ? CATALOG_TABS.filter((t) => t.to !== '/catalog/coaches' && t.to !== '/catalog/pricing')
    : CATALOG_TABS;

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
      {isMember ? (
        <section className="overflow-hidden rounded-[var(--scms-radius-card)] border border-[#0A0806] bg-[#0A0806] text-white">
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-12 lg:items-end">
            <div className="space-y-2.5 lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#D6FF68] px-2.5 py-1 text-[11px] font-extrabold tracking-widest text-[#0A0806] uppercase">
                SmartGym Catalog · Khám phá
              </span>
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-white uppercase sm:text-5xl">
                Cơ sở, Phòng tập & Bộ môn
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-neutral-300">
                Khám phá từng cơ sở và không gian phòng tập, các bộ môn tổ chức tại cơ sở, đội ngũ huấn luyện viên chuyên môn và mức giá gói tập minh bạch.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 border-t border-neutral-800 pt-4 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase">Cơ sở</p>
                <p className="font-display mt-1 text-3xl font-extrabold tabular-nums text-[#D6FF68]">
                  {stats.activeFacilities}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase">Bộ môn</p>
                <p className="font-display mt-1 text-3xl font-extrabold tabular-nums text-white">
                  {stats.activeSports}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase">HLV</p>
                <p className="font-display mt-1 text-3xl font-extrabold tabular-nums text-white">
                  {stats.activeCoaches}
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          <PageHeader
            eyebrow="Danh mục Trung tâm"
            title="Cơ sở, Phòng tập, Bộ môn & HLV"
            description={
              isManager
                ? 'Quản lý cơ sở trước, thiết lập phòng tập & sức chứa, chọn bộ môn tổ chức tại cơ sở và phân công HLV trực thuộc cơ sở.'
                : `Chế độ tra cứu dành cho ${role ? ROLE_LABELS[role] : 'Thành viên'}: xem các cơ sở, phòng tập, bộ môn đang mở, đội ngũ HLV và bảng giá.`
            }
            badge={
              <StatusBadge
                label={isManager ? 'Toàn quyền quản trị' : role ? ROLE_LABELS[role] : 'Thành viên'}
                tone={isManager ? 'lime' : 'sky'}
              />
            }
          />

          {/* KPI Summary Row */}
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Cơ sở đang vận hành"
              value={stats.activeFacilities}
              hint="Chi nhánh quản lý phòng tập & bộ môn"
              icon={Building2}
              accent="lime"
            />
            <StatCard
              label="Bộ môn đang mở"
              value={stats.activeSports}
              hint="Sẵn sàng gắn vào cơ sở & phòng tập"
              icon={Dumbbell}
              accent="sky"
            />
            <StatCard
              label="HLV hoạt động"
              value={stats.activeCoaches}
              hint="1 HLV trực thuộc 1 cơ sở, dạy nhiều môn"
              icon={Award}
              accent="orange"
            />
          </div>
        </>
      )}

      {/* URL-synced Segmented Tab Navigation */}
      <nav
        aria-label="Danh mục trung tâm"
        className="inline-flex w-full flex-wrap gap-1 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-1 sm:w-auto"
      >
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 rounded-[var(--scms-radius-btn)] px-3.5 py-2 text-xs transition-all ${
                  isActive
                    ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                    : 'font-medium text-[var(--scms-text-secondary)] hover:bg-[var(--scms-surface)] hover:text-[var(--scms-text)]'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Nested Routes inside /catalog/* (Facilities first, then Sports, Coaches, Pricing) */}
      <Routes>
        <Route
          index
          element={
            <FacilitiesSection
              isManager={isManager}
              isMember={isMember}
              onDataChanged={() => void refreshSummary()}
            />
          }
        />
        <Route path="facilities" element={<Navigate to="/catalog" replace />} />
        <Route
          path="rooms"
          element={
            <RoomsSection
              isManager={isManager}
              onDataChanged={() => void refreshSummary()}
            />
          }
        />
        <Route
          path="sports"
          element={
            <SportsSection
              isManager={isManager}
              isMember={isMember}
              onDataChanged={() => void refreshSummary()}
            />
          }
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
        <Route
          path="pricing"
          element={<SportPricingSection isManager={isManager} isMember={isMember} />}
        />
        <Route path="*" element={<Navigate to="/catalog" replace />} />
      </Routes>
    </div>
  );
}
