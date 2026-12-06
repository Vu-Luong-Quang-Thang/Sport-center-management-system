import { ModulePlaceholderPage } from '@/components/ui/ModulePlaceholderPage';

export function EnrollmentModulePage() {
  return (
    <ModulePlaceholderPage
      title="Đặt lớp nhóm, Danh sách chờ & Lịch tập theo vai trò"
      trackLabel="Flow 2 · Track 5 · Vu-Luong-Quang-Thang"
      issueNumber={26}
      folderPath="Frontend/src/features/enrollment/"
      description="Khu vực dành cho hội viên đặt/hủy lớp nhóm, quản lý danh sách chờ (waitlist) tự động đẩy chỗ, lễ tân đặt hộ và xem lịch tập/lịch giảng dạy theo vai trò."
      endpoints={[
        'POST /api/classes/{classId}/book',
        'POST /api/classes/{classId}/cancel-booking',
        'POST /api/classes/{classId}/book-for-member',
        'GET /api/schedule/member',
        'GET /api/schedule/coach',
        'GET /api/schedule/manager',
      ]}
    />
  );
}

