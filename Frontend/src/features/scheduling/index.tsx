import { ModulePlaceholderPage } from '@/components/ui/ModulePlaceholderPage';

export function SchedulingModulePage() {
  return (
    <ModulePlaceholderPage
      title="Quản lý Lớp học, Lịch định kỳ & Đề xuất của HLV"
      trackLabel="Track 4 · thanhdat7410"
      issueNumber={23}
      folderPath="Frontend/src/features/scheduling/"
      description="Khu vực dành cho tạo lớp học, xem trước lịch lặp lại (recurring preview), kiểm tra xung đột phòng/HLV và quy trình phê duyệt đề xuất lớp."
      endpoints={[
        'GET /api/classes',
        'POST /api/classes/preview-schedule',
        'POST /api/classes',
        'POST /api/classes/propose',
        'GET /api/classes/proposals',
        'POST /api/classes/{id}/approve',
      ]}
    />
  );
}
