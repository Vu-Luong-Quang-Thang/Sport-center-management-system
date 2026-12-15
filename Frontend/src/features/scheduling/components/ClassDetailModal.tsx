import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, MapPin, Users } from 'lucide-react';
import { AlertBanner, Button, ModalDialog, SkeletonBlock, StatusBadge } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { getTrainingLevelLabel } from '@/lib/trainingOptions';
import { schedulingApi } from '../api/schedulingApi';
import type { ClassDetail, ClassItem } from '../types/scheduling';
import { formatCenterDate, formatCenterTime } from '../utils/time';
import { ApprovalStatusBadge, BookingStatusBadge, ClassLifecycleBadge } from './StatusBadges';

interface ClassDetailModalProps {
  classId: string | null;
  onClose: () => void;
}

export function ClassDetailModal({ classId, onClose }: ClassDetailModalProps) {
  const [detail, setDetail] = useState<ClassDetail | null>(null);
  const [seriesSessions, setSeriesSessions] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!classId) {
      setDetail(null);
      setSeriesSessions([]);
      setError(null);
      return;
    }

    let active = true;
    setLoading(true);
    setSeriesSessions([]);
    setError(null);

    schedulingApi
      .getClassDetail(classId)
      .then((res) => {
        if (!active) return;
        setDetail(res);
        schedulingApi
          .getClasses({
            facilityId: res.facilityId ?? undefined,
            sportId: res.sportId ?? undefined,
            coachId: res.coachId ?? undefined,
          })
          .then((list) => {
            if (!active) return;
            const matching = list
              .filter(
                (item) =>
                  item.className.trim().toLowerCase() === res.className.trim().toLowerCase() &&
                  (item.room ?? '') === (res.room ?? '') &&
                  item.approvalStatus === res.approvalStatus,
              )
              .sort((a, b) => new Date(a.scheduleTime).getTime() - new Date(b.scheduleTime).getTime());
            setSeriesSessions(matching);
          })
          .catch(() => {
            if (active) setSeriesSessions([]);
          });
      })
      .catch((err: unknown) => {
        if (!active) return;
        const message =
          err instanceof ApiError
            ? err.message
            : 'Không thể tải chi tiết lớp học. Vui lòng thử lại.';
        setError(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [classId]);

  const seriesSummary = useMemo(() => {
    if (!detail || seriesSessions.length <= 1) return null;
    const currentIndex = seriesSessions.findIndex((s) => s.id === detail.id);
    const first = seriesSessions[0];
    const last = seriesSessions[seriesSessions.length - 1];
    return {
      total: seriesSessions.length,
      currentNumber: currentIndex >= 0 ? currentIndex + 1 : null,
      startLabel: formatCenterDate(first.scheduleTime),
      endLabel: formatCenterDate(last.scheduleTime),
    };
  }, [detail, seriesSessions]);

  const occupancyPct =
    detail && detail.capacity > 0
      ? Math.min(100, Math.round((detail.currentEnrolled / detail.capacity) * 100))
      : 0;

  return (
    <ModalDialog
      open={classId !== null}
      onClose={onClose}
      title={detail?.className ?? 'Chi tiết lớp học'}
      subtitle="Thông tin lịch học, phòng tập và danh sách học viên đăng ký."
      maxWidth="2xl"
      footer={
        <Button variant="secondary" size="sm" onClick={onClose}>
          Đóng
        </Button>
      }
    >
      <div className="space-y-6">
        {loading ? (
          <div className="space-y-4">
            <div className="flex gap-2">
              <SkeletonBlock className="h-6 w-24" />
              <SkeletonBlock className="h-6 w-28" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <SkeletonBlock className="h-16 w-full" />
              <SkeletonBlock className="h-16 w-full" />
              <SkeletonBlock className="h-16 w-full" />
              <SkeletonBlock className="h-16 w-full" />
            </div>
            <SkeletonBlock className="h-32 w-full" />
          </div>
        ) : error ? (
          <AlertBanner variant="error" title="Không tải được chi tiết" message={error} />
        ) : detail ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <ApprovalStatusBadge status={detail.approvalStatus} />
              <ClassLifecycleBadge
                status={detail.status}
                approvalStatus={detail.approvalStatus}
                scheduleTime={detail.scheduleTime}
              />
              {detail.level ? (
                <StatusBadge label={`Trình độ: ${getTrainingLevelLabel(detail.level)}`} tone="violet" dot={false} />
              ) : null}
              {seriesSummary ? (
                <StatusBadge
                  label={
                    seriesSummary.currentNumber
                      ? `Khóa định kỳ · Buổi ${seriesSummary.currentNumber}/${seriesSummary.total}`
                      : `Khóa định kỳ · ${seriesSummary.total} buổi`
                  }
                  tone="sky"
                  dot={false}
                />
              ) : null}
            </div>

            <div className="grid gap-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[var(--scms-accent-text)]" />
                <div className="text-xs">
                  <p className="font-medium text-[var(--scms-text-muted)]">Ngày học buổi này (UTC+7)</p>
                  <p className="mt-0.5 font-semibold text-[var(--scms-text)]">
                    {formatCenterDate(detail.scheduleTime)}
                  </p>
                  {seriesSummary ? (
                    <p className="mt-1 text-[11px] text-[var(--scms-text-secondary)]">
                      Cả khóa ({seriesSummary.total} buổi):{' '}
                      <strong className="text-[var(--scms-text)]">{seriesSummary.startLabel}</strong> →{' '}
                      <strong className="text-[var(--scms-text)]">{seriesSummary.endLabel}</strong>
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--scms-accent-text)]" />
                <div className="text-xs">
                  <p className="font-medium text-[var(--scms-text-muted)]">Khung giờ & Thời lượng</p>
                  <p className="mt-0.5 font-mono font-semibold text-[var(--scms-accent-text)]">
                    {formatCenterTime(detail.scheduleTime)} – {formatCenterTime(detail.endsAt)} ({detail.durationMinutes} phút)
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--scms-info-text)]" />
                <div className="text-xs">
                  <p className="font-medium text-[var(--scms-text-muted)]">Cơ sở & Phòng tập</p>
                  <p className="mt-0.5 font-semibold text-[var(--scms-text)]">
                    {detail.facilityName ?? 'Chưa rõ cơ sở'} · {detail.room ?? 'Chưa phân phòng'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-[var(--scms-info-text)]" />
                <div className="w-full text-xs">
                  <p className="font-medium text-[var(--scms-text-muted)]">Bộ môn / HLV / Sĩ số</p>
                  <p className="mt-0.5 font-semibold text-[var(--scms-text)]">
                    {detail.sportName ?? '—'} · {detail.coachName ?? 'Chưa gán HLV'}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--scms-border)]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          occupancyPct >= 100
                            ? 'bg-[var(--scms-danger)]'
                            : occupancyPct >= 80
                              ? 'bg-[var(--scms-warn)]'
                              : 'bg-[var(--scms-accent-hover)]'
                        }`}
                        style={{ width: `${occupancyPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] font-bold tabular-nums text-[var(--scms-text)]">
                      {detail.currentEnrolled}/{detail.capacity}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--scms-text)]">
                  Danh sách học viên đăng ký ({detail.enrolledMembers.length})
                </h3>
                <span className="text-xs font-medium tabular-nums text-[var(--scms-text-muted)]">
                  Còn trống{' '}
                  <strong className="text-[var(--scms-accent-text)]">{detail.availableSpots}</strong> chỗ
                </span>
              </div>

              {detail.enrolledMembers.length === 0 ? (
                <div className="rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] px-4 py-6 text-center text-xs text-[var(--scms-text-muted)]">
                  Chưa có học viên nào đăng ký (hoặc bạn không có quyền xem danh sách học viên của lớp do HLV khác phụ trách).
                </div>
              ) : (
                <div className="scms-table-wrap">
                  <table className="scms-table">
                    <thead>
                      <tr>
                        <th className="scms-th">#</th>
                        <th className="scms-th">Học viên</th>
                        <th className="scms-th">Mã hội viên</th>
                        <th className="scms-th">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.enrolledMembers.map((member, index) => (
                        <tr key={member.userId} className="scms-tr">
                          <td className="scms-td font-mono text-xs text-[var(--scms-text-muted)]">
                            {index + 1}
                          </td>
                          <td className="scms-td font-semibold text-[var(--scms-text)]">
                            {member.fullName}
                          </td>
                          <td className="scms-td font-mono text-xs text-[var(--scms-accent-text)]">
                            {member.memberCode ?? '—'}
                          </td>
                          <td className="scms-td">
                            <BookingStatusBadge status={member.bookingStatus} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </ModalDialog>
  );
}
