import { useEffect, useState } from 'react';
import { Calendar, Clock, Loader2, MapPin, Users, X } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiError } from '@/lib/apiClient';
import { schedulingApi } from '../api/schedulingApi';
import type { ClassDetail } from '../types/scheduling';
import { formatCenterDate, formatCenterTime } from '../utils/time';
import { ApprovalStatusBadge, BookingStatusBadge, ClassLifecycleBadge } from './StatusBadges';

interface ClassDetailModalProps {
  classId: string | null;
  onClose: () => void;
}

export function ClassDetailModal({ classId, onClose }: ClassDetailModalProps) {
  const [detail, setDetail] = useState<ClassDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!classId) {
      setDetail(null);
      setError(null);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    schedulingApi
      .getClassDetail(classId)
      .then((res) => {
        if (active) setDetail(res);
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

  if (!classId) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="class-detail-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
              Chi tiết lớp học
            </p>
            <h2 id="class-detail-title" className="mt-0.5 text-lg font-bold text-slate-900">
              {detail?.className ?? 'Đang tải...'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Đóng chi tiết lớp học"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
              Đang tải thông tin lớp học...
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
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    Trình độ: {detail.level}
                  </span>
                ) : null}
              </div>

              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div className="text-xs">
                    <p className="font-medium text-slate-500">Ngày học (UTC+7)</p>
                    <p className="font-semibold text-slate-900">{formatCenterDate(detail.scheduleTime)}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div className="text-xs">
                    <p className="font-medium text-slate-500">Khung giờ & Thời lượng</p>
                    <p className="font-semibold text-slate-900">
                      {formatCenterTime(detail.scheduleTime)} – {formatCenterTime(detail.endsAt)} ({detail.durationMinutes} phút)
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div className="text-xs">
                    <p className="font-medium text-slate-500">Cơ sở & Phòng tập</p>
                    <p className="font-semibold text-slate-900">
                      {detail.facilityName ?? 'Chưa rõ cơ sở'} · {detail.room ?? 'Chưa phân phòng'}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div className="text-xs">
                    <p className="font-medium text-slate-500">Bộ môn / HLV / Sĩ số</p>
                    <p className="font-semibold text-slate-900">
                      {detail.sportName ?? '—'} · {detail.coachName ?? 'Chưa gán HLV'} · {detail.currentEnrolled}/{detail.capacity} chỗ
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Danh sách học viên đăng ký ({detail.enrolledMembers.length})
                  </h3>
                  <span className="text-xs text-slate-500">
                    Còn trống {detail.availableSpots} chỗ
                  </span>
                </div>

                {detail.enrolledMembers.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                    Chưa có học viên nào đăng ký (hoặc bạn không có quyền xem danh sách học viên của lớp do HLV khác phụ trách).
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                      <thead className="bg-slate-50 font-semibold text-slate-600">
                        <tr>
                          <th className="px-3.5 py-2.5">#</th>
                          <th className="px-3.5 py-2.5">Học viên</th>
                          <th className="px-3.5 py-2.5">Mã hội viên</th>
                          <th className="px-3.5 py-2.5">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {detail.enrolledMembers.map((member, index) => (
                          <tr key={member.userId}>
                            <td className="px-3.5 py-2.5 font-mono text-slate-500">{index + 1}</td>
                            <td className="px-3.5 py-2.5 font-semibold text-slate-900">{member.fullName}</td>
                            <td className="px-3.5 py-2.5 font-mono text-slate-600">{member.memberCode ?? '—'}</td>
                            <td className="px-3.5 py-2.5">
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

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
