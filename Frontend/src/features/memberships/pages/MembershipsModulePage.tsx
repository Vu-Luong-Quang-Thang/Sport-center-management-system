import { ModulePlaceholderPage } from '@/components/ui/ModulePlaceholderPage';

export function MembershipsModulePage() {
  return (
    <ModulePlaceholderPage
      title="Hồ sơ cá nhân, Danh mục Gói tập & Đăng ký gói"
      trackLabel="Flow 1 · Track 2 · HuyLe002"
      issueNumber={15}
      folderPath="Frontend/src/features/memberships/"
      description="Khu vực dành cho giao diện hồ sơ hội viên, danh sách gói tập và quản lý vòng đời gói đăng ký (mua, gia hạn, tạm ngưng, kích hoạt lại, hủy)."
      endpoints={[
        'GET /api/users/me',
        'PUT /api/users/me/profile',
        'GET /api/packages',
        'GET /api/subscriptions/me',
        'POST /api/subscriptions',
        'POST /api/subscriptions/{subscriptionId}/renew',
      ]}
    />
  );
}

