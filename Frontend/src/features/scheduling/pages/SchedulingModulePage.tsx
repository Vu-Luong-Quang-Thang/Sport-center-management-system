import { useCallback, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { CalendarDays, CalendarPlus, CheckSquare, ClipboardList, RefreshCw } from 'lucide-react';
import { AlertBanner, Button, PageHeader, StatusBadge } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { ApiError } from '@/lib/apiClient';
import { ROLE_LABELS, USER_ROLES } from '@/lib/roles';
import { schedulingApi } from '../api/schedulingApi';
import { ClassDetailModal } from '../components/ClassDetailModal';
import { ClassesDirectoryPanel } from '../components/ClassesDirectoryPanel';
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
          { to: '/scheduling', label: 'Lớp & Đề xuất của tôi', icon: ClipboardList, end: true },
          { to: '/scheduling/propose', label: 'Đề xuất mở lớp', icon: CalendarPlus, end: false },
          { to: '/scheduling/directory', label: 'Lịch lớp trung tâm', icon: CalendarDays, end: false },
        ]
      : [{ to: '/scheduling', label: 'Lịch lớp trung tâm', icon: CalendarDays, end: true }];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Flow 2 · Lịch lớp & Điều phối"
        title="Quản lý Lịch lớp, Xem trước & Đề xuất mở lớp"
        description={
          isManager
            ? 'Tạo lớp đơn hoặc định kỳ theo tuần, xem trước lịch dự kiến, dời lịch hoặc hủy lớp và duyệt đề xuất từ huấn luyện viên.'
            : isCoach
              ? 'Gửi đề xuất mở lớp mới (tối thiểu trước 24 giờ), xem trước lịch lặp, theo dõi phê duyệt và xem danh sách học viên lớp phụ trách.'
              : 'Tra cứu lịch lớp toàn trung tâm và danh sách học viên đã đăng ký.'
        }
        badge={
          <StatusBadge
            label={role ? ROLE_LABELS[role] : 'Nhân sự'}
            tone={isManager ? 'lime' : isCoach ? 'sky' : 'slate'}
          />
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void loadReferences();
              triggerRefreshAll();
            }}
            disabled={loadingRefs}
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loadingRefs ? 'animate-spin' : ''}`} />}
          >
            Đồng bộ dữ liệu
          </Button>
        }
      />

      {/* Segmented Tab Bar */}
      <nav
        aria-label="Phân hệ lịch lớp học"
        className="inline-flex w-full flex-wrap gap-1 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-1 sm:w-auto"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const badgeCount = 'badge' in tab && typeof tab.badge === 'number' ? tab.badge : 0;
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
              {({ isActive }) => (
                <>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                  {badgeCount > 0 ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                        isActive
                          ? 'bg-[#090b10] text-[#a3e635]'
                          : 'border border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] text-[var(--scms-warn-text)]'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  ) : null}
                </>
              )}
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
