import { BookingStatus } from '../types/booking';

const styles: Record<BookingStatus, string> = {
  [BookingStatus.Pending]: 'bg-amber-50 text-amber-700 ring-amber-200', [BookingStatus.Confirmed]: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  [BookingStatus.Waiting]: 'bg-sky-50 text-sky-700 ring-sky-200', [BookingStatus.Cancelled]: 'bg-slate-100 text-slate-600 ring-slate-200',
  [BookingStatus.Rejected]: 'bg-rose-50 text-rose-700 ring-rose-200', [BookingStatus.ClassCancelled]: 'bg-rose-50 text-rose-700 ring-rose-200',
};
const labels: Record<BookingStatus, string> = {
  [BookingStatus.Pending]: 'Đang xử lý', [BookingStatus.Confirmed]: 'Đã xác nhận', [BookingStatus.Waiting]: 'Danh sách chờ', [BookingStatus.Cancelled]: 'Đã hủy',
  [BookingStatus.Rejected]: 'Bị từ chối', [BookingStatus.ClassCancelled]: 'Lớp đã hủy',
};

export function BookingStatusBadge({ status }: { status: BookingStatus | null }) {
  return status !== null ? <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${styles[status]}`}>{labels[status]}</span> : null;
}
