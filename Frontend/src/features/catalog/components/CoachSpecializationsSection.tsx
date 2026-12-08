import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Star,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { catalogApi } from '../api/catalogApi';
import type {
  CoachSportAssignment,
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
      const [coachList, sportList] = await Promise.all([
        catalogApi.getCoaches(isManager && includeInactive),
        catalogApi.getSports(false),
      ]);
      setCoaches(coachList);
      setSports(sportList);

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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isManager
                  ? 'Tìm tên, email hoặc chuyên môn HLV...'
                  : 'Tìm tên hoặc chuyên môn HLV...'
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          {isManager ? (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => setIncludeInactive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Hiện HLV ngừng hoạt động
            </label>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => void loadBaseData()}
          disabled={loadingList}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
          Tải lại
        </button>
      </div>

      {feedback ? <AlertBanner variant={feedback.variant} message={feedback.message} /> : null}

      {loadingList ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Đang tải danh sách huấn luyện viên...
        </div>
      ) : coaches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Award className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">Chưa có huấn luyện viên nào</p>
          <p className="mt-1 text-xs text-slate-500">
            Hãy tạo tài khoản vai trò Coach trong mục Quản lý tài khoản trước khi phân công bộ môn.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Coach list */}
          <div className="space-y-2.5 lg:col-span-5">
            {filteredCoaches.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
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
                    className={`w-full rounded-2xl border p-4 text-left transition-all ${
                      selected
                        ? 'border-emerald-500 bg-emerald-50/50 shadow-sm ring-1 ring-emerald-500/30'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-bold text-slate-900">{coach.fullName}</p>
                          {isSelf ? (
                            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              Bạn
                            </span>
                          ) : null}
                        </div>
                        {coach.email ? (
                          <p className="mt-0.5 truncate text-xs text-slate-500">{coach.email}</p>
                        ) : null}
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          coach.isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {coach.isActive ? 'Hoạt động' : 'Tạm ngừng'}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                      {coach.specialty ? <span>{coach.specialty}</span> : null}
                      {coach.experienceYears !== null ? <span>{coach.experienceYears} năm KN</span> : null}
                      {coach.rating !== null ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {coach.rating.toFixed(1)}
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Selected Coach specializations */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              {!selectedCoach ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Chọn một huấn luyện viên bên trái để xem hoặc phân công bộ môn.
                </div>
              ) : loadingAssignment ? (
                <div className="flex items-center justify-center py-12 text-sm text-slate-500">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
                  Đang tải bộ môn của {selectedCoach.fullName}...
                </div>
              ) : !isCoachLoaded ? (
                <div className="space-y-3 py-10 text-center">
                  <p className="text-sm font-semibold text-slate-800">
                    Chưa thể tải dữ liệu phân công của {selectedCoach.fullName}
                  </p>
                  <p className="text-xs text-slate-500">
                    Hệ thống tạm khóa thao tác chỉnh sửa để tránh ghi đè dữ liệu không đồng bộ.
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadCoachAssignment(selectedCoach.coachId)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Thử tải lại
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-5 w-5 text-emerald-600" />
                        <h3 className="text-base font-bold text-slate-900">{selectedCoach.fullName}</h3>
                      </div>
                      {selectedCoach.email || selectedCoach.specialty ? (
                        <p className="mt-1 text-xs text-slate-500">
                          {[
                            selectedCoach.email,
                            selectedCoach.specialty ? `Chuyên ngành: ${selectedCoach.specialty}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      ) : null}
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      Đã gán: {activeAssignedSports.length} bộ môn
                    </span>
                  </div>

                  {isManager ? (
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                          Chọn các bộ môn HLV được phép giảng dạy
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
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
                        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                          HLV hiện có {inactiveAssignedSports.length} liên kết bộ môn đã ngừng hoạt động (
                          <span className="font-semibold">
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
                              className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-55 ${
                                checked
                                  ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold">{sport.name}</p>
                                {sport.description ? (
                                  <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                                    {sport.description}
                                  </p>
                                ) : null}
                              </div>
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                  checked
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {checked ? <Check className="h-3.5 w-3.5" /> : null}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                        <span className="text-xs text-slate-500">
                          {hasUnsavedChanges
                            ? 'Bạn có thay đổi chưa lưu.'
                            : 'Danh sách phân công đã đồng bộ với máy chủ.'}
                        </span>
                        <button
                          type="button"
                          disabled={!isCoachLoaded || !selectedCoach.isActive || !hasUnsavedChanges || saving}
                          onClick={() => void handleSaveAssignments()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {saving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          Lưu chuyên môn
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                        Bộ môn đang phụ trách
                      </p>
                      {activeAssignedSports.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                          Huấn luyện viên này chưa được phân công bộ môn nào.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {activeAssignedSports.map((sport) => (
                            <span
                              key={sport.id}
                              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"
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
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        Kiểm tra nhanh điều kiện phân công lớp (Staff API)
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <select
                          value={checkSportId}
                          onChange={(e) => {
                            setCheckSportId(e.target.value);
                            setQualificationResult(null);
                          }}
                          className="min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                        >
                          {sports.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleQuickQualificationCheck()}
                          disabled={checkingQualification || !checkSportId}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          {checkingQualification ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                          Kiểm tra
                        </button>
                      </div>

                      {qualificationResult !== null ? (
                        <div
                          className={`mt-2.5 flex items-center gap-2 text-xs font-semibold ${
                            qualificationResult ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {qualificationResult ? (
                            <>
                              <CheckCircle2 className="h-4 w-4" />
                              Đủ chuyên môn — HLV được phép mở và giảng dạy lớp ở bộ môn này.
                            </>
                          ) : (
                            <>
                              <XCircle className="h-4 w-4" />
                              Chưa đủ chuyên môn — không thể phân công HLV cho bộ môn này.
                            </>
                          )}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
