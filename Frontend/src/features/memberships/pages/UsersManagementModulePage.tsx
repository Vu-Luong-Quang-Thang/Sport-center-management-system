import { ModulePlaceholderPage } from '@/components/ui/ModulePlaceholderPage';

export function UsersManagementModulePage() {
  return (
    <ModulePlaceholderPage
      title="Quản lý Tài khoản, Nhân sự & Huấn luyện viên"
      trackLabel="Flow 1 · Track 2 · HuyLe002"
      issueNumber={15}
      folderPath="Frontend/src/features/memberships/"
      description="Khu vực dành cho Quản lý trung tâm quản trị danh sách người dùng, vai trò, hồ sơ huấn luyện viên và trạng thái kích hoạt."
      endpoints={[
        'GET /api/users',
        'GET /api/users/{userId}',
        'PUT /api/users/{userId}/role',
        'PUT /api/users/{userId}/status',
        'POST /api/auth/register',
      ]}
    />
  );
}

