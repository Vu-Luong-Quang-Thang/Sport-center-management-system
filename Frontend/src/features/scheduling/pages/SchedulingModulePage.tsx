import { useCallback, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { CalendarDays, CalendarPlus, CheckSquare, ClipboardList, RefreshCw, Users } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { useAuth } from '@/features/auth';
import { ApiError } from '@/lib/apiClient';
import { ROLE_LABELS, USER_ROLES } from '@/lib/roles';
import { schedulingApi } from '../api/schedulingApi';
import { ClassDetailModal } from '../components/ClassDetailModal';
import { ClassesDirectoryPanel } from '../components/ClassesDirectoryPanel';
import { CoachMembersPanel } from '../components/CoachMembersPanel';
import { CoachSchedulePanel } from '../components/CoachSchedulePanel';
import { MyProposalsPanel } from '../components/MyProposalsPanel';
import { PendingProposalsPanel } from '../components/PendingProposalsPanel';
import { ScheduleBuilderForm } from '../components/ScheduleBuilderForm';
import type { ClassItem, FacilityOption, SportOption } from '../types/scheduling';

export function SchedulingModulePage() {
  const { role, coachId } = useAuth();
  const isManager = role === USER_ROLES.CENTER_MANAGER;
  const isCoach = role === USER_ROLES.COACH;

  const [sports, setSports] = useState<SportOption[]>([]);
  const [facilities, setFacilities] = useState<FacilityOption[]>([]);
  const [pendingProposals, setPendingProposals] = useState<ClassItem[]>([]);
  const [loadingRefs, setLoadingRefs] = useState(true);
  const [loadingPending, setLoadingPending] = useState(false);
  const [refError, setRefError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const [detailClassId, setDetailClassId] = useState<string | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const loadReferences = useCallback(async () => {
    setLoadingRefs(true);
    setRefError(null);
    try {
      const [sportList, facilityList] = await Promise.all([
        schedulingApi.getSports(isManager),
        schedulingApi.getFacilities(isManager),
      ]);
      setSports(sportList);
      setFacilities(facilityList);
    } catch (err: unknown) {
      setRefError(
        err instanceof ApiError ? err.message : 'Không thể tải danh mục bộ môn & cơ sở từ API.',
      );
    } finally {
      setLoadingRefs(false);
    }
  }, [isManager]);

  const loadPendingProposals = useCallback(async () => {
    if (!isManager) {
      setPendingProposals([]);
      return;
    }
    setLoadingPending(true);
    try {
      const pending = await schedulingApi.getPendingProposals();
      setPendingProposals(pending);
    } catch {
      // Errors on individual panel loads are handled gracefully without blocking the workspace
    } finally {
      setLoadingPending(false);
    }
  }, [isManager]);

  useEffect(() => {
    void loadReferences();
    void loadPendingProposals();
  }, [loadPendingProposals, loadReferences]);

  const triggerRefreshAll = (message?: string) => {
    if (message) {
      setBannerSuccess(message);
    }
    setRefreshSignal((prev) => prev + 1);
    if (isManager) {
      void loadPendingProposals();
    }
  };

  const tabs = isManager
    ? [
        { to: '/scheduling', label: 'Lịch lớp & Quản lý', icon: CalendarDays, end: true },
        { to: '/scheduling/create', label: 'Tạo lớp & Preview', icon: CalendarPlus, end: false },
        {
          to: '/scheduling/proposals',
          label: 'Duyệt đề xuất',
          icon: CheckSquare,
          badge: pendingProposals.length,
          end: false,
        },
      ]
    : isCoach
      ? [
          { to: '/scheduling', label: 'Lịch giảng dạy', icon: CalendarDays, end: true },
          { to: '/scheduling/proposals', label: 'Đề xuất của tôi', icon: ClipboardList, end: false },
          { to: '/scheduling/propose', label: 'Đề xuất mở lớp', icon: CalendarPlus, end: false },
          { to: '/scheduling/members', label: 'Học viên phụ trách', icon: Users, end: false },
          { to: '/scheduling/directory', label: 'Lịch lớp trung tâm', icon: CalendarDays, end: false },
        ]
      : [{ to: '/scheduling', label: 'Lịch lớp trung tâm', icon: CalendarDays, end: true }];

  const activeSportsCount = sports.filter((s) => s.isActive).length;
  const activeFacilitiesCount = facilities.filter((f) => f.isActive).length;

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 p-6 text-white shadow-md">
        <div className="pointer-events-none absolute -top-12 -right-12 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Flow 2 · Lịch lớp · {role ? ROLE_LABELS[role] : 'Nhân sự'}</span>
            </div>
            <h1 className="pt-1 text-2xl font-extrabold tracking-tight text-white">
              Quản lý Lịch lớp, Xem trước & Đề xuất mở lớp
            </h1>
            <p className="max-w-3xl text-sm text-slate-300">
              {isManager
                ? 'Tạo lớp đơn hoặc định kỳ theo tuần, xem trước lịch dự kiến, dời lịch hoặc hủy lớp và duyệt đề xuất từ huấn luyện viên.'
                : isCoach
                  ? 'Theo dõi lịch giảng dạy theo tuần, quản lý sĩ số học viên từng lớp và gửi đề xuất mở lớp mới (tối thiểu trước 24 giờ).'
                  : 'Tra cứu lịch lớp toàn trung tâm và danh sách học viên đã đăng ký.'}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2 backdrop-blur-sm">
              <p className="text-base font-extrabold text-emerald-400 tabular-nums">{activeSportsCount}</p>
              <p className="text-[11px] text-slate-300">Bộ môn mở</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2 backdrop-blur-sm">
              <p className="text-base font-extrabold text-emerald-400 tabular-nums">{activeFacilitiesCount}</p>
              <p className="text-[11px] text-slate-300">Cơ sở mở</p>
            </div>
            {isManager ? (
              <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2 backdrop-blur-sm">
                <p className="text-base font-extrabold text-amber-300 tabular-nums">{pendingProposals.length}</p>
                <p className="text-[11px] text-slate-300">Chờ duyệt</p>
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => {
                void loadReferences();
                triggerRefreshAll();
              }}
              disabled={loadingRefs}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingRefs ? 'animate-spin' : ''}`} />
              Đồng bộ dữ liệu
            </button>
          </div>
        </div>
      </div>

      <nav
        aria-label="Phân hệ lịch lớp học"
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 ? (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950">
                  {tab.badge}
                </span>
              ) : null}
            </NavLink>
          );
        })}
      </nav>

      {refError ? <AlertBanner variant="error" title="Lỗi tải danh mục" message={refError} /> : null}
      {bannerSuccess ? <AlertBanner variant="success" title="Cập nhật thành công" message={bannerSuccess} /> : null}

      <Routes>
        {isManager ? (
          <>
            <Route
              index
              element={
                <ClassesDirectoryPanel
                  isManager
                  sports={sports}
                  facilities={facilities}
                  refreshSignal={refreshSignal}
                  onSelectDetail={setDetailClassId}
                  onMutated={(msg) => triggerRefreshAll(msg)}
                />
              }
            />
            <Route
              path="create"
              element={
                <ScheduleBuilderForm
                  mode="manager"
                  coachIdFromAuth={coachId}
                  sports={sports}
                  facilities={facilities}
                  onCreated={(created) =>
                    triggerRefreshAll(
                      `Đã tạo ${created.length} buổi lớp "${created[0]?.className ?? ''}".`,
                    )
                  }
                />
              }
            />
            <Route
              path="proposals"
              element={
                <PendingProposalsPanel
                  proposals={pendingProposals}
                  loading={loadingPending}
                  onRefresh={loadPendingProposals}
                  onSelectDetail={setDetailClassId}
                  onActionSuccess={(msg) => triggerRefreshAll(msg)}
                />
              }
            />
          </>
        ) : isCoach ? (
          <>
            <Route
              index
              element={
                <CoachSchedulePanel
                  coachId={coachId}
                  refreshSignal={refreshSignal}
                  onSelectDetail={setDetailClassId}
                />
              }
            />
            <Route
              path="proposals"
              element={
                <MyProposalsPanel
                  refreshSignal={refreshSignal}
                  onSelectDetail={setDetailClassId}
                  onActionSuccess={(msg) => triggerRefreshAll(msg)}
                />
              }
            />
            <Route
              path="propose"
              element={
                <ScheduleBuilderForm
                  mode="coach"
                  coachIdFromAuth={coachId}
                  sports={sports}
                  facilities={facilities}
                  onCreated={(created) =>
                    triggerRefreshAll(
                      `Đã gửi đề xuất ${created.length} buổi lớp "${created[0]?.className ?? ''}".`,
                    )
                  }
                />
              }
            />
            <Route
              path="members"
              element={
                <CoachMembersPanel coachId={coachId} refreshSignal={refreshSignal} />
              }
            />
            <Route
              path="directory"
              element={
                <ClassesDirectoryPanel
                  isManager={false}
                  sports={sports}
                  facilities={facilities}
                  refreshSignal={refreshSignal}
                  onSelectDetail={setDetailClassId}
                  onMutated={(msg) => triggerRefreshAll(msg)}
                />
              }
            />
          </>
        ) : (
          <Route
            index
            element={
              <ClassesDirectoryPanel
                isManager={false}
                sports={sports}
                facilities={facilities}
                refreshSignal={refreshSignal}
                onSelectDetail={setDetailClassId}
                onMutated={(msg) => triggerRefreshAll(msg)}
              />
            }
          />
        )}

        <Route path="*" element={<Navigate to="/scheduling" replace />} />
      </Routes>

      <ClassDetailModal classId={detailClassId} onClose={() => setDetailClassId(null)} />
    </div>
  );
}
