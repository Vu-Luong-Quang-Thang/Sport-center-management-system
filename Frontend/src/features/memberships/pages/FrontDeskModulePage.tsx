import { ModulePlaceholderPage } from '@/components/ui/ModulePlaceholderPage';

export function FrontDeskModulePage() {
  return (
    <ModulePlaceholderPage
      title="Đăng ký hội viên & Gói tập tại quầy lễ tân"
      trackLabel="Flow 1 · Track 2 · HuyLe002"
      issueNumber={15}
      folderPath="Frontend/src/features/memberships/"
      description="Khu vực dành cho Lễ tân và Quản lý tra cứu hội viên và tạo nhanh hồ sơ + gói tập tại quầy."
      endpoints={[
        'POST /api/reception/registrations',
        'GET /api/users',
        'GET /api/packages',
      ]}
    />
  );
}
