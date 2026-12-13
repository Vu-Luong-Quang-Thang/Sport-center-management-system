import { StatusBadge, type StatusTone } from '@/components/ui';
import { BookingStatus } from '../types/booking';

const tones: Record<BookingStatus, StatusTone> = {
  [BookingStatus.Pending]: 'amber',
  [BookingStatus.Confirmed]: 'lime',
  [BookingStatus.Waiting]: 'sky',
  [BookingStatus.Cancelled]: 'slate',
  [BookingStatus.Rejected]: 'rose',
  [BookingStatus.ClassCancelled]: 'rose',
};

const labels: Record<BookingStatus, string> = {
  [BookingStatus.Pending]: 'Đang xử lý',
  [BookingStatus.Confirmed]: 'Đã xác nhận',
  [BookingStatus.Waiting]: 'Danh sách chờ',
  [BookingStatus.Cancelled]: 'Đã hủy',
  [BookingStatus.Rejected]: 'Bị từ chối',
  [BookingStatus.ClassCancelled]: 'Lớp đã hủy',
};

export function BookingStatusBadge({ status }: { status: BookingStatus | null }) {
  if (status === null) return null;
  return <StatusBadge label={labels[status]} tone={tones[status]} />;
}
