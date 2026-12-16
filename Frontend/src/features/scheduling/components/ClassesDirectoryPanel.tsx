import { useCallback, useEffect, useState } from 'react';
import { Ban, CalendarX2, Eye, Pencil, RefreshCw, RotateCcw } from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  SectionCard,
  SkeletonCard,
} from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type {
  ClassItem,
  FacilityOption,
  SportOption,
} from '../types/scheduling';
import { CLASS_LEVEL_OPTIONS, getClassLevelLabel, getClassTypeLabel } from '../utils/levels';
import { formatCenterDate, formatCenterTime, isFutureIso } from '../utils/time';
import { EditClassModal } from './EditClassModal';
import { ReasonOrConfirmModal } from './ReasonOrConfirmModal';
import { ApprovalStatusBadge, ClassLifecycleBadge } from './StatusBadges';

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
  const [onlyAvailableFuture, setOnlyAvailableFuture] = useState(!isManager);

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

  const handleResetFilters = () => {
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
      <SectionCard
        title={`Bộ lọc lịch lớp học (${classes.length} lớp)`}
        subtitle="Lọc theo bộ môn, cơ sở, khoảng ngày (UTC+7), phòng tập và trạng thái mở lớp."
        actions={
          <>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3 py-1.5 text-xs font-semibold text-[var(--scms-text-secondary)] transition-colors hover:border-[var(--scms-border-strong)] hover:text-[var(--scms-text)]">
              <input
                type="checkbox"
                checked={onlyAvailableFuture}
                onChange={(e) => setOnlyAvailableFuture(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[var(--scms-accent-hover)]"
              />
              Chỉ lớp sắp diễn ra & đã duyệt
            </label>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleResetFilters}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Đặt lại
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => void loadClasses()}
              disabled={loading}
              leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Làm mới
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="dir-sport" className="scms-label mb-1">
              Bộ môn
            </label>
            <select
              id="dir-sport"
              value={sportId}
              onChange={(e) => setSportId(e.target.value)}
              className="scms-select"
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
            <label htmlFor="dir-facility" className="scms-label mb-1">
              Cơ sở
            </label>
            <select
              id="dir-facility"
              value={facilityId}
              onChange={(e) => setFacilityId(e.target.value)}
              className="scms-select"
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
            <label htmlFor="dir-from" className="scms-label mb-1">
              Từ ngày (UTC+7)
            </label>
            <input
              id="dir-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="scms-input"
            />
          </div>

          <div>
            <label htmlFor="dir-to" className="scms-label mb-1">
              Đến ngày (UTC+7)
            </label>
            <input
              id="dir-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="scms-input"
            />
          </div>

          <div>
            <label htmlFor="dir-room" className="scms-label mb-1">
              Phòng tập
            </label>
            <input
              id="dir-room"
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="VD: Studio A"
              className="scms-input"
            />
          </div>

          <div>
            <label htmlFor="dir-level" className="scms-label mb-1">
              Trình độ
            </label>
            <select
              id="dir-level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="scms-select"
            >
              <option value="">Tất cả trình độ</option>
              {CLASS_LEVEL_OPTIONS.map((lvl) => (
                <option key={lvl.value} value={lvl.value}>
                  {lvl.label}
                </option>
              ))}
            </select>
          </div>

          {isManager && !onlyAvailableFuture ? (
            <>
              <div>
                <label htmlFor="dir-approval" className="scms-label mb-1">
                  Trạng thái duyệt
                </label>
                <select
                  id="dir-approval"
                  value={approvalStatus}
                  onChange={(e) => setApprovalStatus(e.target.value)}
                  className="scms-select"
                >
                  <option value="">Tất cả</option>
                  <option value="approved">Đã duyệt</option>
                  <option value="pending">Chờ duyệt</option>
                  <option value="rejected">Từ chối</option>
                </select>
              </div>

              <div>
                <label htmlFor="dir-status" className="scms-label mb-1">
                  Trạng thái mở lớp
                </label>
                <select
                  id="dir-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'cancelled')}
                  className="scms-select"
                >
                  <option value="all">Tất cả</option>
                  <option value="active">Đang mở</option>
                  <option value="cancelled">Đã hủy</option>
                </select>
              </div>
            </>
          ) : null}
        </div>
      </SectionCard>

      {error ? <AlertBanner variant="error" message={error} /> : null}

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard lines={4} />
        </div>
      ) : classes.length === 0 ? (
        <EmptyState
          icon={CalendarX2}
          title="Không tìm thấy lớp học phù hợp"
          description="Thử mở rộng khoảng ngày hoặc đặt lại bộ lọc để xem toàn bộ lịch lớp."
          action={
            <Button variant="secondary" size="sm" onClick={handleResetFilters} leftIcon={<RotateCcw className="h-3.5 w-3.5" />}>
              Đặt lại bộ lọc
            </Button>
          }
        />
      ) : (
        <div className="scms-table-wrap">
          <table className="scms-table">
            <thead>
              <tr>
                <th className="scms-th">Lớp học</th>
                <th className="scms-th">Bộ môn / HLV</th>
                <th className="scms-th">Cơ sở / Phòng</th>
                <th className="scms-th">Lịch học (UTC+7)</th>
                <th className="scms-th">Sĩ số</th>
                <th className="scms-th">Trạng thái</th>
                <th className="scms-th text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((item) => {
                const isApproved = item.approvalStatus.trim().toLowerCase() === 'approved';
                const isFuture = isFutureIso(item.scheduleTime);
                const canEdit = isManager && item.status && isApproved && isFuture;
                const canCancel = isManager && item.status && isApproved && isFuture;
                const fillPct =
                  item.capacity > 0 ? Math.min(100, Math.round((item.currentEnrolled / item.capacity) * 100)) : 0;

                return (
                  <tr key={item.id} className="scms-tr">
                    <td className="scms-td">
                      <p className="font-bold text-[var(--scms-text)]">{item.className}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--scms-text-muted)]">
                        {getClassLevelLabel(item.level)} · {getClassTypeLabel(item.classType)} · {item.durationMinutes} phút
                      </p>
                    </td>
                    <td className="scms-td">
                      <p className="font-semibold text-[var(--scms-text)]">{item.sportName ?? '—'}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--scms-text-muted)]">
                        {item.coachName ?? 'Chưa gán HLV'}
                      </p>
                    </td>
                    <td className="scms-td">
                      <p className="font-semibold text-[var(--scms-text)]">{item.facilityName ?? '—'}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--scms-text-muted)]">
                        {item.room ?? 'Chưa gán phòng'}
                        {item.roomMaxCapacity ? ` (Tối đa ${item.roomMaxCapacity})` : ''}
                      </p>
                    </td>
                    <td className="scms-td whitespace-nowrap">
                      <p className="font-semibold text-[var(--scms-text)]">
                        {formatCenterDate(item.scheduleTime)}
                      </p>
                      <span className="mt-1 inline-flex rounded-[var(--scms-radius-btn)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--scms-accent-text)]">
                        {formatCenterTime(item.scheduleTime)}–{formatCenterTime(item.endsAt)}
                      </span>
                    </td>
                    <td className="scms-td whitespace-nowrap">
                      <div className="w-28">
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="font-mono font-bold tabular-nums text-[var(--scms-text)]">
                            {item.currentEnrolled}/{item.capacity}
                          </span>
                          <span className="text-[10px] tabular-nums text-[var(--scms-text-muted)]">
                            Còn {item.availableSpots}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--scms-surface-alt)]">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              fillPct >= 100
                                ? 'bg-[var(--scms-danger)]'
                                : fillPct >= 80
                                  ? 'bg-[var(--scms-warn)]'
                                  : 'bg-[var(--scms-accent-hover)]'
                            }`}
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="scms-td">
                      <div className="flex flex-wrap gap-1.5">
                        <ApprovalStatusBadge status={item.approvalStatus} />
                        <ClassLifecycleBadge
                          status={item.status}
                          approvalStatus={item.approvalStatus}
                          scheduleTime={item.scheduleTime}
                        />
                      </div>
                    </td>
                    <td className="scms-td text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onSelectDetail(item.id)}
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          Chi tiết
                        </Button>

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
                              className="inline-flex h-8 items-center gap-1 rounded-[var(--scms-radius-btn)] border border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] px-3 text-xs font-semibold text-[var(--scms-info-text)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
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
                              className="inline-flex h-8 items-center gap-1 rounded-[var(--scms-radius-btn)] border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] px-3 text-xs font-semibold text-[var(--scms-danger-text)] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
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
