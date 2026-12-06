import { ModulePlaceholderPage } from '@/components/ui/ModulePlaceholderPage';

export function MembershipsModulePage() {
  return (
    <ModulePlaceholderPage
      title="Hồ sơ cá nhân, Danh mục Gói tập & Đăng ký gói"
      trackLabel="Track 2 · HuyLe002"
      issueNumber={15}
      folderPath="Frontend/src/features/memberships/"
      description="Khu vực dành cho giao diện hồ sơ hội viên, danh sách gói tập và quản lý vòng đời gói đăng ký (mua, gia hạn, tạm ngưng, kích hoạt lại, hủy)."
      endpoints={[
        'GET /api/users/me',
        'PUT /api/users/me',
        'GET /api/packages',
        'GET /api/subscriptions/my',
        'POST /api/subscriptions',
        'POST /api/subscriptions/{id}/renew',
      ]}
    />
  );
}

export function FrontDeskModulePage() {
  return (
    <ModulePlaceholderPage
      title="Đăng ký hội viên & Gói tập tại quầy lễ tân"
      trackLabel="Track 2 · HuyLe002"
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

export function UsersManagementModulePage() {
  return (
    <ModulePlaceholderPage
      title="Quản lý Tài khoản, Nhân sự & Huấn luyện viên"
      trackLabel="Track 2 · HuyLe002"
      issueNumber={15}
      folderPath="Frontend/src/features/memberships/"
      description="Khu vực dành cho Quản lý trung tâm quản trị danh sách người dùng, vai trò, hồ sơ huấn luyện viên và trạng thái kích hoạt."
      endpoints={[
        'GET /api/users',
        'POST /api/users',
        'PUT /api/users/{id}/role',
        'PUT /api/users/{id}/status',
        'GET /api/coaches',
      ]}
    />
  );
}
