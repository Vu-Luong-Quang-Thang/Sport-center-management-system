import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ban, CalendarDays, Eye, Filter, List, Loader2, Pencil, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import {
  CLASS_LEVEL_SUGGESTIONS,
  type ClassItem,
  type FacilityOption,
  type SportOption,
} from '../types/scheduling';
import { formatCenterDate, formatCenterTime, isFutureIso } from '../utils/time';
import { EditClassModal } from './EditClassModal';
import { ReasonOrConfirmModal } from './ReasonOrConfirmModal';
import { ApprovalStatusBadge, ClassLifecycleBadge } from './StatusBadges';
import { WeeklyCalendarGrid } from './WeeklyCalendarGrid';

interface ClassesDirectoryPanelProps {
  isManager: boolean;
  sports: SportOption[];
  facilities: FacilityOption[];
  refreshSignal: number;
  onSelectDetail: (classId: string) => void;
  onMutated: (message: string) => void;
}

export function ClassesDirectoryPanel({
  isManager,
  sports,
  facilities,
  refreshSignal,
  onSelectDetail,
  onMutated,
}: ClassesDirectoryPanelProps) {
  const [sportId, setSportId] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [level, setLevel] = useState('');
  const [room, setRoom] = useState('');
  const [approvalStatus, setApprovalStatus] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'cancelled'>('all');
  const [onlyAvailableFuture, setOnlyAvailableFuture] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'week'>('list');
  const [weekOffset, setWeekOffset] = useState(0);

  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editTarget, setEditTarget] = useState<ClassItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ClassItem | null>(null);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filter = {
        sportId: sportId || undefined,
        facilityId: facilityId || undefined,
        from: fromDate ? `${fromDate}T00:00:00+07:00` : undefined,
        to: toDate ? `${toDate}T23:59:59+07:00` : undefined,
        level: level.trim() || undefined,
        room: room.trim() || undefined,
        approvalStatus: isManager && !onlyAvailableFuture && approvalStatus ? approvalStatus : undefined,
        status:
          isManager && !onlyAvailableFuture && statusFilter !== 'all'
            ? statusFilter === 'active'
            : undefined,
      };

      const rows = onlyAvailableFuture
        ? await schedulingApi.getAvailableClasses(filter)
        : await schedulingApi.getClasses(filter);

      setClasses(rows);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Không thể tải danh sách lớp học.');
    } finally {
      setLoading(false);
    }
  }, [
    approvalStatus,
    facilityId,
    fromDate,
    isManager,
    level,
    onlyAvailableFuture,
    room,
    sportId,
    statusFilter,
    toDate,
  ]);

  useEffect(() => {
    void loadClasses();
  }, [loadClasses, refreshSignal]);

  const visibleClasses = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    if (!keyword) return classes;
    return classes.filter((item) =>
      [item.className, item.coachName, item.sportName, item.facilityName, item.room]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(keyword)),
    );
  }, [classes, searchQuery]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSportId('');
    setFacilityId('');
    setFromDate('');
    setToDate('');
    setLevel('');
    setRoom('');
    setApprovalStatus('');
    setStatusFilter('all');
    setOnlyAvailableFuture(false);
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelSubmitting(true);
    setCancelError(null);

    try {
      const res = await schedulingApi.cancelClass(cancelTarget.id);
      const className = cancelTarget.className;
      setCancelTarget(null);
      const bookingNote =
        res.affectedBookings > 0
          ? ` (${res.affectedBookings} lượt đặt chỗ liên quan đã chuyển sang hủy lớp)`
          : '';
      onMutated(`${res.message} Lớp "${className}"${bookingNote}.`);
      await loadClasses();
    } catch (err: unknown) {
      setCancelError(err instanceof ApiError ? err.message : 'Không thể hủy lớp học.');
    } finally {
      setCancelSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">
              Bộ lọc lịch lớp học ({visibleClasses.length} lớp)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  viewMode === 'list' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-white'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Danh sách
              </button>
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  viewMode === 'week' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-white'
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Lịch tuần
              </button>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={onlyAvailableFuture}
                onChange={(e) => setOnlyAvailableFuture(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-emerald-600"
              />
              Chỉ lớp sắp diễn ra & đã duyệt
            </label>

            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đặt lại
            </button>

            <button
              type="button"
              onClick={() => void loadClasses()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Tìm kiếm nhanh
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên lớp, huấn luyện viên, bộ môn, cơ sở, phòng tập..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Bộ môn</label>
            <select
              value={sportId}
              onChange={(e) => setSportId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
            >
              <option value="">Tất cả bộ môn</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Cơ sở</label>
            <select
              value={facilityId}
              onChange={(e) => setFacilityId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
            >
              <option value="">Tất cả cơ sở</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Từ ngày (UTC+7)</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Đến ngày (UTC+7)</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Phòng tập</label>
            <input
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="VD: Studio A"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">Trình độ</label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
            >
              <option value="">Tất cả trình độ</option>
              {CLASS_LEVEL_SUGGESTIONS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          {isManager && !onlyAvailableFuture ? (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Trạng thái duyệt
                </label>
                <select
                  value={approvalStatus}
                  onChange={(e) => setApprovalStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                >
                  <option value="">Tất cả</option>
                  <option value="approved">Đã duyệt</option>
                  <option value="pending">Chờ duyệt</option>
                  <option value="rejected">Từ chối</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Trạng thái mở lớp
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'cancelled')}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
                >
                  <option value="all">Tất cả</option>
                  <option value="active">Đang mở</option>
                  <option value="cancelled">Đã hủy</option>
                </select>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {error ? <AlertBanner variant="error" message={error} /> : null}

      {viewMode === 'week' && !loading ? (
        <WeeklyCalendarGrid
          classes={visibleClasses}
          weekOffset={weekOffset}
          onWeekOffsetChange={setWeekOffset}
          onSelectDetail={onSelectDetail}
          emptyActionLabel="Xem dạng bảng danh sách"
          onEmptyAction={() => setViewMode('list')}
        />
      ) : (
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
            Đang tải lịch lớp học...
          </div>
        ) : visibleClasses.length === 0 ? (
          <div className="px-4 py-14 text-center text-sm text-slate-500">
            Không tìm thấy lớp học nào phù hợp điều kiện lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Lớp học</th>
                  <th className="px-4 py-3">Bộ môn / HLV</th>
                  <th className="px-4 py-3">Cơ sở / Phòng</th>
                  <th className="px-4 py-3">Lịch học (UTC+7)</th>
                  <th className="px-4 py-3">Sĩ số</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {visibleClasses.map((item) => {
                  const isApproved = item.approvalStatus.trim().toLowerCase() === 'approved';
                  const isFuture = isFutureIso(item.scheduleTime);
                  const canEdit = isManager && item.status && isApproved && isFuture;
                  const canCancel = isManager && item.status && isApproved && isFuture;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{item.className}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.level ?? 'Tất cả trình độ'} · {item.durationMinutes} phút
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{item.sportName ?? '—'}</p>
                        <p className="text-[11px] text-slate-500">{item.coachName ?? 'Chưa gán HLV'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{item.facilityName ?? '—'}</p>
                        <p className="text-[11px] text-slate-500">{item.room ?? 'Toàn cơ sở'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{formatCenterDate(item.scheduleTime)}</p>
                        <p className="font-mono text-[11px] text-slate-600">
                          {formatCenterTime(item.scheduleTime)}–{formatCenterTime(item.endsAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                        {item.currentEnrolled}/{item.capacity}
                        <span className="block text-[10px] font-normal text-slate-500">
                          Còn {item.availableSpots} chỗ
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <ApprovalStatusBadge status={item.approvalStatus} />
                          <ClassLifecycleBadge
                            status={item.status}
                            approvalStatus={item.approvalStatus}
                            scheduleTime={item.scheduleTime}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectDetail(item.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Chi tiết
                          </button>

                          {isManager ? (
                            <>
                              <button
                                type="button"
                                disabled={!canEdit}
                                title={
                                  canEdit
                                    ? 'Chỉnh sửa / Dời lịch lớp'
                                    : 'Chỉ sửa được lớp đã duyệt, còn hoạt động và chưa diễn ra'
                                }
                                onClick={() => setEditTarget(item)}
                                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Sửa
                              </button>

                              <button
                                type="button"
                                disabled={!canCancel}
                                title={
                                  canCancel
                                    ? 'Hủy lớp học'
                                    : 'Chỉ hủy được lớp đã duyệt, đang mở và chưa diễn ra'
                                }
                                onClick={() => {
                                  setCancelError(null);
                                  setCancelTarget(item);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Hủy
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      <EditClassModal
        item={editTarget}
        sports={sports}
        facilities={facilities}
        onClose={() => setEditTarget(null)}
        onSaved={(_, msg) => {
          setEditTarget(null);
          onMutated(msg);
          void loadClasses();
        }}
      />

      <ReasonOrConfirmModal
        open={cancelTarget !== null}
        title="Xác nhận hủy lớp học"
        description={
          cancelTarget
            ? `Hủy lớp "${cancelTarget.className}" (${formatCenterDate(cancelTarget.scheduleTime)} ${formatCenterTime(cancelTarget.scheduleTime)}) sẽ chuyển toàn bộ đặt chỗ đang hoạt động sang trạng thái hủy lớp và gửi thông báo cho học viên/HLV.`
            : ''
        }
        confirmLabel="Xác nhận hủy lớp"
        confirmTone="danger"
        submitting={cancelSubmitting}
        error={cancelError}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
