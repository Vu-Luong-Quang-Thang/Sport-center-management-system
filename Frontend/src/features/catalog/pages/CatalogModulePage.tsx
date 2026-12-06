import { ModulePlaceholderPage } from '@/components/ui/ModulePlaceholderPage';

export function CatalogModulePage() {
  return (
    <ModulePlaceholderPage
      title="Quản lý Bộ môn, Cơ sở, Chuyên môn HLV & Bảng giá"
      trackLabel="Flow 2 · Track 3 · TriLee2021"
      issueNumber={20}
      folderPath="Frontend/src/features/catalog/"
      description="Khu vực dành cho giao diện quản trị bộ môn thể thao, cơ sở/phòng tập, phân công bộ môn cho huấn luyện viên và bảng giá theo bộ môn."
      endpoints={[
        'GET /api/sports',
        'GET /api/sports/{id}/pricing',
        'GET /api/sports/{id}/coaches',
        'GET /api/facilities',
        'GET /api/coaches/{coachId}/sports',
        'PUT /api/coaches/{coachId}/sports',
      ]}
    />
  );
}
