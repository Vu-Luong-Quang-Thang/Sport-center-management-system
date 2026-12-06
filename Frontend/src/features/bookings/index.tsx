import { ModulePlaceholderPage } from '@/components/ui/ModulePlaceholderPage';

export function BookingsModulePage() {
  return (
    <ModulePlaceholderPage
      title="Đặt lớp nhóm, Danh sách chờ & Lịch tập theo vai trò"
      trackLabel="Track 5 · Vu-Luong-Quang-Thang"
      issueNumber={26}
      folderPath="Frontend/src/features/bookings/"
      description="Khu vực dành cho hội viên đặt/hủy lớp nhóm, quản lý danh sách chờ (waitlist) tự động đẩy chỗ và xem lịch tập/lịch giảng dạy theo vai trò."
      endpoints={[
        'POST /api/classes/{id}/bookings',
        'POST /api/bookings/{id}/cancel',
        'GET /api/bookings/my',
        'GET /api/schedule/member',
        'GET /api/schedule/coach',
        'GET /api/schedule/manager',
      ]}
    />
  );
}
