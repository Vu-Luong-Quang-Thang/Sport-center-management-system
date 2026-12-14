import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  SectionCard,
  SkeletonBlock,
  SkeletonCard,
  StatusBadge,
} from '@/components/ui';
import { catalogApi } from '../api/catalogApi';
import type {
  CoachSportAssignment,
  FacilityItem,
  SportCoachSummary,
  SportItem,
} from '../types/catalog';
import { getErrorMessage } from './catalogFormatters';

interface CoachSpecializationsSectionProps {
  isManager: boolean;
  isStaff: boolean;
  currentCoachId: string | null;
}

export function CoachSpecializationsSection({
  isManager,
  isStaff,
  currentCoachId,
}: CoachSpecializationsSectionProps) {
  const [coaches, setCoaches] = useState<SportCoachSummary[]>([]);
  const [sports, setSports] = useState<SportItem[]>([]);
  const [facilities, setFacilities] = useState<FacilityItem[]>([]);
  const [savingFacility, setSavingFacility] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [search, setSearch] = useState('');

  const [selectedCoachId, setSelectedCoachId] = useState<string | null>(currentCoachId);
  const [loadedCoachId, setLoadedCoachId] = useState<string | null>(null);
  const [assignment, setAssignment] = useState<CoachSportAssignment | null>(null);
  const [draftSportIds, setDraftSportIds] = useState<string[]>([]);
  const [loadingAssignment, setLoadingAssignment] = useState(false);
  const [saving, setSaving] = useState(false);

  const [checkSportId, setCheckSportId] = useState<string>('');
  const [qualificationResult, setQualificationResult] = useState<boolean | null>(null);
  const [checkingQualification, setCheckingQualification] = useState(false);

  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success' | 'info'; message: string } | null>(null);

  const assignmentAbortRef = useRef<AbortController | null>(null);
  const assignmentRequestIdRef = useRef(0);
  const qualificationRequestIdRef = useRef(0);
  const selectedCoachIdRef = useRef<string | null>(selectedCoachId);

  useEffect(() => {
    selectedCoachIdRef.current = selectedCoachId;
  }, [selectedCoachId]);

  const loadBaseData = useCallback(async () => {
    setLoadingList(true);
    setFeedback(null);
    try {
      const [coachList, sportList, facilityList] = await Promise.all([
        catalogApi.getCoaches(isManager && includeInactive),
        catalogApi.getSports(false),
        catalogApi.getFacilities(false),
      ]);
      setCoaches(coachList);
      setSports(sportList);
      setFacilities(facilityList);

      setSelectedCoachId((prev) => {
        if (prev && coachList.some((c) => c.coachId === prev)) {
          return prev;
        }
        if (currentCoachId && coachList.some((c) => c.coachId === currentCoachId)) {
          return currentCoachId;
        }
        return coachList[0]?.coachId ?? null;
      });

      setCheckSportId((prev) => (prev && sportList.some((s) => s.id === prev) ? prev : sportList[0]?.id ?? ''));
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể tải danh sách huấn luyện viên và bộ môn.'),
      });
    } finally {
      setLoadingList(false);
    }
  }, [currentCoachId, includeInactive, isManager]);

  useEffect(() => {
    void loadBaseData();
  }, [loadBaseData]);

  const loadCoachAssignment = useCallback(
    async (coachId: string) => {
      assignmentAbortRef.current?.abort();
      const controller = new AbortController();
      assignmentAbortRef.current = controller;
      const requestId = ++assignmentRequestIdRef.current;
      qualificationRequestIdRef.current += 1;

      setLoadedCoachId(null);
      setAssignment(null);
      setDraftSportIds([]);
      setQualificationResult(null);
      setCheckingQualification(false);
      setLoadingAssignment(true);

      try {
        const data = await catalogApi.getCoachSports(coachId, isManager, controller.signal);
        if (controller.signal.aborted || requestId !== assignmentRequestIdRef.current) {
          return;
        }
        setAssignment(data);
        setLoadedCoachId(data.coachId);
        setDraftSportIds(data.sports.filter((s) => s.isActive).map((s) => s.id));
      } catch (error) {
        if (controller.signal.aborted || requestId !== assignmentRequestIdRef.current) {
          return;
        }
        setAssignment(null);
        setLoadedCoachId(null);
        setDraftSportIds([]);
        setFeedback({
          variant: 'error',
          message: getErrorMessage(error, 'Không thể tải danh sách chuyên môn của huấn luyện viên.'),
        });
      } finally {
        if (!controller.signal.aborted && requestId === assignmentRequestIdRef.current) {
          setLoadingAssignment(false);
        }
      }
    },
    [isManager],
  );

  useEffect(() => {
    if (selectedCoachId) {
      void loadCoachAssignment(selectedCoachId);
    } else {
      assignmentAbortRef.current?.abort();
      assignmentAbortRef.current = null;
      assignmentRequestIdRef.current += 1;
      qualificationRequestIdRef.current += 1;
      setLoadingAssignment(false);
      setLoadedCoachId(null);
      setAssignment(null);
      setDraftSportIds([]);
      setQualificationResult(null);
    }

    return () => {
      assignmentAbortRef.current?.abort();
    };
  }, [loadCoachAssignment, selectedCoachId]);

  const filteredCoaches = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return coaches;
    return coaches.filter(
      (c) =>
        c.fullName.toLowerCase().includes(keyword) ||
        (c.email ?? '').toLowerCase().includes(keyword) ||
        (c.specialty ?? '').toLowerCase().includes(keyword),
    );
  }, [coaches, search]);

  const selectedCoach = useMemo(
    () => coaches.find((c) => c.coachId === selectedCoachId) ?? null,
    [coaches, selectedCoachId],
  );

  const isCoachLoaded =
    selectedCoachId !== null &&
    loadedCoachId === selectedCoachId &&
    assignment !== null &&
    assignment.coachId === selectedCoachId &&
    !loadingAssignment;

  const activeAssignedSports = useMemo(
    () => (isCoachLoaded ? assignment.sports.filter((s) => s.isActive) : []),
    [assignment, isCoachLoaded],
  );

  const inactiveAssignedSports = useMemo(
    () => (isCoachLoaded ? assignment.sports.filter((s) => !s.isActive) : []),
    [assignment, isCoachLoaded],
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!isCoachLoaded) return false;
    const saved = new Set(activeAssignedSports.map((s) => s.id));
    if (saved.size !== draftSportIds.length) return true;
    return draftSportIds.some((id) => !saved.has(id));
  }, [activeAssignedSports, draftSportIds, isCoachLoaded]);

  const toggleDraftSport = (sportId: string) => {
    if (!isCoachLoaded) return;
    setDraftSportIds((prev) =>
      prev.includes(sportId) ? prev.filter((id) => id !== sportId) : [...prev, sportId],
    );
  };

  const handleAssignFacility = async (newFacilityId: string) => {
    if (!selectedCoachId || !newFacilityId) return;
    setSavingFacility(true);
    setFeedback(null);
    try {
      const updated = await catalogApi.assignCoachFacility(selectedCoachId, newFacilityId);
      setCoaches((prev) =>
        prev.map((c) =>
          c.coachId === selectedCoachId
            ? { ...c, facilityId: updated.facilityId, facilityName: updated.facilityName }
            : c,
        ),
      );
      setFeedback({
        variant: 'success',
        message: `Đã gán HLV ${updated.fullName} trực thuộc cơ sở '${updated.facilityName ?? ''}'.`,
      });
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể cập nhật cơ sở trực thuộc của huấn luyện viên.'),
      });
    } finally {
      setSavingFacility(false);
    }
  };

  const handleSaveAssignments = async () => {
    if (!selectedCoachId || !isCoachLoaded || !assignment || assignment.coachId !== selectedCoachId) {
      return;
    }

    const targetCoachId = selectedCoachId;
    const payloadSportIds = Array.from(
      new Set([...draftSportIds, ...inactiveAssignedSports.map((s) => s.id)]),
    );

    setSaving(true);
    setFeedback(null);
    try {
      const updated = await catalogApi.replaceCoachSports(targetCoachId, payloadSportIds);
      if (selectedCoachIdRef.current === targetCoachId) {
        setAssignment(updated);
        setLoadedCoachId(updated.coachId);
        setDraftSportIds(updated.sports.filter((s) => s.isActive).map((s) => s.id));
        setQualificationResult(null);
      }

      const activeCount = updated.sports.filter((s) => s.isActive).length;
      const inactiveCount = updated.sports.length - activeCount;
      const preservedNote =
        inactiveCount > 0 ? ` (giữ nguyên ${inactiveCount} bộ môn đã ngừng hoạt động)` : '';

      setFeedback({
        variant: 'success',
        message: `Đã lưu ${activeCount} bộ môn chuyên môn cho HLV ${updated.coachName}${preservedNote}.`,
      });
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể cập nhật phân công bộ môn cho huấn luyện viên.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickQualificationCheck = async () => {
    if (!selectedCoachId || !checkSportId) return;
    const targetCoachId = selectedCoachId;
    const requestId = ++qualificationRequestIdRef.current;

    setCheckingQualification(true);
    setFeedback(null);
    try {
      const result = await catalogApi.checkCoachQualified(targetCoachId, checkSportId);
      if (
        requestId !== qualificationRequestIdRef.current ||
        selectedCoachIdRef.current !== targetCoachId
      ) {
        return;
      }
      setQualificationResult(result.isQualified);
    } catch (error) {
      if (
        requestId !== qualificationRequestIdRef.current ||
        selectedCoachIdRef.current !== targetCoachId
      ) {
        return;
      }
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể kiểm tra chuyên môn huấn luyện viên.'),
      });
    } finally {
      if (requestId === qualificationRequestIdRef.current) {
        setCheckingQualification(false);
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="scms-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--scms-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isManager
                  ? 'Tìm tên, email hoặc chuyên môn HLV...'
                  : 'Tìm tên hoặc chuyên môn HLV...'
              }
              aria-label="Tìm kiếm huấn luyện viên"
              className="scms-input pl-10"
            />
          </div>

          {isManager ? (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3.5 py-2.5 text-xs font-medium text-[var(--scms-text-secondary)] transition-colors hover:border-[var(--scms-border-strong)] hover:text-[var(--scms-text)]">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => setIncludeInactive(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--scms-accent-hover)]"
              />
              Hiện HLV ngừng hoạt động
            </label>
          ) : null}
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => void loadBaseData()}
          disabled={loadingList}
          leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />}
        >
          Tải lại
        </Button>
      </div>

      {feedback ? <AlertBanner variant={feedback.variant} message={feedback.message} /> : null}

      {loadingList ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </div>
          <div className="lg:col-span-7">
            <SkeletonCard lines={5} />
          </div>
        </div>
      ) : coaches.length === 0 ? (
        <EmptyState
          icon={Award}
          title="Chưa có huấn luyện viên nào"
          description="Hãy tạo tài khoản vai trò Coach trong mục Quản lý tài khoản trước khi phân công bộ môn."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Coach list */}
          <div className="space-y-2.5 lg:col-span-5">
            {filteredCoaches.length === 0 ? (
              <div className="rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] p-6 text-center text-xs text-[var(--scms-text-muted)]">
                Không có huấn luyện viên khớp từ khóa "{search}".
              </div>
            ) : (
              filteredCoaches.map((coach) => {
                const selected = coach.coachId === selectedCoachId;
                const isSelf = currentCoachId !== null && coach.coachId === currentCoachId;
                return (
                  <button
                    key={coach.coachId}
                    type="button"
                    onClick={() => {
                      setSelectedCoachId(coach.coachId);
                      setFeedback(null);
                    }}
                    className={`w-full rounded-[var(--scms-radius-card)] border p-4 text-left transition-all ${
                      selected
                        ? 'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] ring-1 ring-[var(--scms-accent-border)]'
                        : 'border-[var(--scms-border)] bg-[var(--scms-surface)] shadow-[var(--scms-shadow-card)] hover:border-[var(--scms-border-strong)] hover:bg-[var(--scms-surface-hover)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-bold text-[var(--scms-text)]">
                            {coach.fullName}
                          </p>
                          {isSelf ? (
                            <StatusBadge label="Bạn" tone="lime" dot={false} />
                          ) : null}
                        </div>
                        {coach.email ? (
                          <p className="mt-0.5 truncate font-mono text-xs text-[var(--scms-text-muted)]">
                            {coach.email}
                          </p>
                        ) : null}
                      </div>

                      <StatusBadge
                        label={coach.isActive ? 'Hoạt động' : 'Tạm ngừng'}
                        tone={coach.isActive ? 'lime' : 'amber'}
                      />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-[var(--scms-text-muted)]">
                      {coach.specialty ? (
                        <span className="font-medium text-[var(--scms-text-secondary)]">
                          {coach.specialty}
                        </span>
                      ) : null}
                      {coach.experienceYears !== null ? (
                        <span className="tabular-nums">{coach.experienceYears} năm KN</span>
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Selected Coach specializations */}
          <div className="lg:col-span-7">
            <SectionCard>
              {!selectedCoach ? (
                <div className="py-12 text-center text-sm text-[var(--scms-text-muted)]">
                  Chọn một huấn luyện viên bên trái để xem hoặc phân công bộ môn.
                </div>
              ) : loadingAssignment ? (
                <div className="space-y-4 py-4">
                  <SkeletonBlock className="h-6 w-52" />
                  <SkeletonBlock className="h-4 w-72" />
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <SkeletonBlock className="h-16 w-full" />
                    <SkeletonBlock className="h-16 w-full" />
                    <SkeletonBlock className="h-16 w-full" />
                    <SkeletonBlock className="h-16 w-full" />
                  </div>
                </div>
              ) : !isCoachLoaded ? (
                <div className="space-y-3 py-10 text-center">
                  <p className="text-sm font-semibold text-[var(--scms-text)]">
                    Chưa thể tải dữ liệu phân công của {selectedCoach.fullName}
                  </p>
                  <p className="text-xs text-[var(--scms-text-muted)]">
                    Hệ thống tạm khóa thao tác chỉnh sửa để tránh ghi đè dữ liệu không đồng bộ.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void loadCoachAssignment(selectedCoach.coachId)}
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  >
                    Thử tải lại
                  </Button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--scms-border)] pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-5 w-5 text-[var(--scms-accent-text)]" />
                        <h3 className="text-base font-bold text-[var(--scms-text)]">
                          {selectedCoach.fullName}
                        </h3>
                      </div>
                      {selectedCoach.email || selectedCoach.specialty || selectedCoach.facilityName ? (
                        <p className="mt-1 text-xs text-[var(--scms-text-muted)]">
                          {[
                            selectedCoach.facilityName ? `Cơ sở trực thuộc: ${selectedCoach.facilityName}` : null,
                            selectedCoach.email,
                            selectedCoach.specialty ? `Chuyên ngành: ${selectedCoach.specialty}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      ) : null}
                    </div>
                    <StatusBadge
                      label={`Đã gán: ${activeAssignedSports.length} bộ môn`}
                      tone="sky"
                      dot={false}
                    />
                  </div>

                  {isManager ? (
                    <div className="space-y-4">
                      <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold tracking-wider text-[var(--scms-text-secondary)] uppercase">
                              Cơ sở trực thuộc (1 HLV = 1 cơ sở)
                            </p>
                            <p className="mt-0.5 text-[11px] text-[var(--scms-text-muted)]">
                              HLV chỉ được giảng dạy tại đúng cơ sở trực thuộc (chặn đổi nếu còn lớp sắp diễn ra ở cơ sở cũ).
                            </p>
                          </div>
                          <select
                            aria-label="Chọn cơ sở trực thuộc cho HLV"
                            value={selectedCoach.facilityId ?? ''}
                            disabled={savingFacility || !selectedCoach.isActive}
                            onChange={(e) => void handleAssignFacility(e.target.value)}
                            className="scms-select w-auto min-w-[210px]"
                          >
                            <option value="" disabled>
                              -- Chọn cơ sở --
                            </option>
                            {facilities.map((fac) => (
                              <option key={fac.id} value={fac.id}>
                                {fac.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-bold tracking-wider text-[var(--scms-text-secondary)] uppercase">
                          Chọn các bộ môn HLV được phép giảng dạy
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--scms-text-muted)]">
                          Hệ thống sẽ chặn gỡ bộ môn nếu HLV vẫn còn lớp học sắp diễn ra ở bộ môn đó.
                        </p>
                      </div>

                      {!selectedCoach.isActive ? (
                        <AlertBanner
                          variant="info"
                          message="Huấn luyện viên đang ở trạng thái tạm ngừng hoạt động nên không thể chỉnh sửa phân công bộ môn."
                        />
                      ) : null}

                      {inactiveAssignedSports.length > 0 ? (
                        <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] px-3.5 py-2.5 text-xs text-[var(--scms-warn-text)]">
                          HLV hiện có {inactiveAssignedSports.length} liên kết bộ môn đã ngừng hoạt động (
                          <span className="font-bold">
                            {inactiveAssignedSports.map((s) => s.name).join(', ')}
                          </span>
                          ). Các liên kết này được tự động giữ nguyên khi bạn lưu thay đổi.
                        </div>
                      ) : null}

                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {sports.map((sport) => {
                          const checked = draftSportIds.includes(sport.id);
                          return (
                            <button
                              key={sport.id}
                              type="button"
                              disabled={!isCoachLoaded || !selectedCoach.isActive || saving}
                              onClick={() => toggleDraftSport(sport.id)}
                              className={`flex items-center justify-between gap-3 rounded-[var(--scms-radius-btn)] border px-3.5 py-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                                checked
                                  ? 'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-text)]'
                                  : 'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)] hover:border-[var(--scms-border-strong)] hover:text-[var(--scms-text)]'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold">{sport.name}</p>
                                {sport.description ? (
                                  <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--scms-text-muted)]">
                                    {sport.description}
                                  </p>
                                ) : null}
                              </div>
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                  checked
                                    ? 'border-[var(--scms-accent-hover)] bg-[var(--scms-accent)] text-[var(--scms-accent-ink)]'
                                    : 'border-[var(--scms-border-strong)] bg-[var(--scms-surface)]'
                                }`}
                              >
                                {checked ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : null}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--scms-border)] pt-4">
                        <span className="text-xs text-[var(--scms-text-muted)]">
                          {hasUnsavedChanges
                            ? 'Bạn có thay đổi chưa lưu.'
                            : 'Danh sách phân công đã đồng bộ với máy chủ.'}
                        </span>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={!isCoachLoaded || !selectedCoach.isActive || !hasUnsavedChanges}
                          loading={saving}
                          onClick={() => void handleSaveAssignments()}
                          leftIcon={<Save className="h-3.5 w-3.5" />}
                        >
                          Lưu chuyên môn
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs font-bold tracking-wider text-[var(--scms-text-secondary)] uppercase">
                        Bộ môn đang phụ trách
                      </p>
                      {activeAssignedSports.length === 0 ? (
                        <p className="rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] p-4 text-xs text-[var(--scms-text-muted)]">
                          Huấn luyện viên này chưa được phân công bộ môn nào.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {activeAssignedSports.map((sport) => (
                            <span
                              key={sport.id}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--scms-accent-text)]"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {sport.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick staff qualification verification */}
                  {isStaff && sports.length > 0 ? (
                    <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--scms-text)]">
                        <ShieldCheck className="h-4 w-4 text-[var(--scms-accent-text)]" />
                        Kiểm tra nhanh điều kiện phân công lớp
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <select
                          value={checkSportId}
                          onChange={(e) => {
                            setCheckSportId(e.target.value);
                            setQualificationResult(null);
                          }}
                          aria-label="Chọn bộ môn để kiểm tra chuyên môn"
                          className="scms-select min-w-[180px] flex-1"
                        >
                          {sports.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void handleQuickQualificationCheck()}
                          disabled={!checkSportId}
                          loading={checkingQualification}
                        >
                          Kiểm tra
                        </Button>
                      </div>

                      {qualificationResult !== null ? (
                        <div
                          className={`mt-2.5 flex items-center gap-2 text-xs font-semibold ${
                            qualificationResult
                              ? 'text-[var(--scms-success-text)]'
                              : 'text-[var(--scms-danger-text)]'
                          }`}
                        >
                          {qualificationResult ? (
                            <>
                              <CheckCircle2 className="h-4 w-4 shrink-0" />
                              Đủ chuyên môn — HLV được phép mở và giảng dạy lớp ở bộ môn này.
                            </>
                          ) : (
                            <>
                              <XCircle className="h-4 w-4 shrink-0" />
                              Chưa đủ chuyên môn — không thể phân công HLV cho bộ môn này.
                            </>
                          )}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )}
            </SectionCard>
          </div>
        </div>
      )}
    </div>
  );
}
