import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Edit3,
  Eye,
  Lock,
  RefreshCw,
  Search,
  Shield,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AlertBanner,
  ApiProblemAlert,
  Button,
  EmptyState,
  ModalDialog,
  PageHeader,
  SectionCard,
  SkeletonCard,
  StatCard,
  StatusBadge,
  type StatusTone,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { ROLE_LABELS, USER_ROLES, type UserRole } from '@/lib/roles';
import { catalogApi } from '@/features/catalog/api/catalogApi';
import type { CatalogOptionsResponse } from '@/features/catalog/types/catalog';
import {
  membershipApi,
  type CreateStaffAccount,
  type UserProfile,
  type UserProfileUpdate,
} from '../api/membershipApi';

const roleOptions: UserRole[] = [
  USER_ROLES.CENTER_MANAGER,
  USER_ROLES.RECEPTIONIST,
  USER_ROLES.COACH,
  USER_ROLES.MEMBER,
];

const ROLE_TONES: Record<UserRole, StatusTone> = {
  [USER_ROLES.CENTER_MANAGER]: 'violet',
  [USER_ROLES.RECEPTIONIST]: 'sky',
  [USER_ROLES.COACH]: 'orange',
  [USER_ROLES.MEMBER]: 'lime',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UsersManagementModulePage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [filter, setFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [catalogOptions, setCatalogOptions] = useState<CatalogOptionsResponse | null>(null);

  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [editingSelectedUser, setEditingSelectedUser] = useState(false);
  const [loadingUserId, setLoadingUserId] = useState<string | null>(null);

  const [createStaffModalOpen, setCreateStaffModalOpen] = useState(false);
  const [creatingStaff, setCreatingStaff] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUsers(await membershipApi.getUsers());
    } catch (err) {
      setError(err instanceof Error ? err : 'Không tải được danh sách người dùng.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void catalogApi.getCatalogOptions().then(setCatalogOptions).catch(() => setCatalogOptions(null));
  }, []);

  const changeRole = async (person: UserProfile, role: string) => {
    setSavingId(person.id);
    setError(null);
    setNotice(null);
    try {
      await membershipApi.updateUserRole(person.id, role);
      setNotice(`Đã cập nhật vai trò của ${person.fullName}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : 'Không cập nhật được vai trò.');
    } finally {
      setSavingId(null);
    }
  };

  const toggleStatus = async (person: UserProfile) => {
    setSavingId(person.id);
    setError(null);
    setNotice(null);
    try {
      await membershipApi.updateUserStatus(person.id, !person.isActive);
      setNotice(`Đã ${person.isActive ? 'khóa' : 'kích hoạt'} tài khoản ${person.fullName}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : 'Không cập nhật được trạng thái.');
    } finally {
      setSavingId(null);
    }
  };

  const deactivateUser = async (person: UserProfile) => {
    setSavingId(person.id);
    setError(null);
    setNotice(null);
    try {
      await membershipApi.deleteUser(person.id);
      setNotice(`Đã xóa mềm tài khoản ${person.fullName}; dữ liệu lịch sử được giữ lại.`);
      await load();
      if (selectedUser?.id === person.id) setSelectedUser({ ...person, isActive: false });
    } catch (err) {
      setError(err instanceof Error ? err : 'Không thể vô hiệu hóa tài khoản.');
    } finally {
      setSavingId(null);
    }
  };

  const showDetails = async (person: UserProfile) => {
    setLoadingUserId(person.id);
    setError(null);
    try {
      setSelectedUser(await membershipApi.getUser(person.id));
      setEditingSelectedUser(false);
    } catch (err) {
      setError(err instanceof Error ? err : 'Không tải được hồ sơ người dùng.');
    } finally {
      setLoadingUserId(null);
    }
  };

  const saveSelectedUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedUser) return;
    setError(null);
    setNotice(null);
    setSavingId(selectedUser.id);
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '').trim();
    const request: UserProfileUpdate = {
      fullName: value('fullName'),
      email: value('email'),
      phoneNumber: value('phoneNumber') || null,
      dateOfBirth: value('dateOfBirth') || null,
      gender: value('gender') || null,
      emergencyContact: value('emergencyContact') || null,
      address: value('address') || null,
      ...(selectedUser.role === USER_ROLES.MEMBER
        ? {
            trainingGoal: value('trainingGoal') || null,
            trainingLevel: value('trainingLevel') || null,
          }
        : {}),
      ...(selectedUser.role === USER_ROLES.COACH
        ? {
            coachSpecialties: value('coachSpecialties') || null,
            coachCertifications: value('coachCertifications') || null,
            coachExperienceYears: value('coachExperienceYears')
              ? Number(value('coachExperienceYears'))
              : null,
            coachBio: value('coachBio') || null,
          }
        : {}),
    };
    try {
      const updated = await membershipApi.updateUserProfile(selectedUser.id, request);
      setSelectedUser(updated);
      setEditingSelectedUser(false);
      setNotice(`Đã cập nhật hồ sơ ${updated.fullName}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : 'Không cập nhật được hồ sơ.');
    } finally {
      setSavingId(null);
    }
  };

  const createStaff = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setCreatingStaff(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const value = (name: string) => String(form.get(name) ?? '').trim();
    const request: CreateStaffAccount = {
      fullName: value('fullName'),
      email: value('email'),
      role: value('role') as CreateStaffAccount['role'],
      phoneNumber: value('phoneNumber') || null,
      dateOfBirth: value('dateOfBirth') || null,
      gender: value('gender') || null,
    };
    try {
      const created = await membershipApi.createStaffAccount(request);
      setNotice(
        `Đã tạo tài khoản ${created.role === USER_ROLES.COACH ? 'huấn luyện viên' : 'lễ tân'} ${created.fullName}. Tài khoản chưa có mật khẩu; hãy dùng Quên mật khẩu với email đã đăng ký để đặt mật khẩu lần đầu.`,
      );
      formElement.reset();
      setCreateStaffModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : 'Không tạo được tài khoản nhân viên.');
    } finally {
      setCreatingStaff(false);
    }
  };

  const visibleUsers = users.filter((person) => {
    if (roleFilter !== 'all' && person.role !== roleFilter) return false;
    const q = filter.toLocaleLowerCase().trim();
    if (!q) return true;
    return [person.fullName, person.email, person.phoneNumber, person.memberCode, person.role].some(
      (value) => value?.toLocaleLowerCase().includes(q),
    );
  });

  const activeCount = users.filter((u) => u.isActive).length;
  const memberCount = users.filter((u) => u.role === USER_ROLES.MEMBER).length;
  const coachCount = users.filter((u) => u.role === USER_ROLES.COACH).length;
  const staffCount = users.filter(
    (u) => u.role === USER_ROLES.CENTER_MANAGER || u.role === USER_ROLES.RECEPTIONIST,
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quản trị tài khoản & Nhân sự"
        title="Quản lý người dùng"
        description="Tra cứu danh bạ trung tâm, phân quyền vai trò nhân sự, quản lý trạng thái hoạt động và tạo tài khoản nhân viên."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void load()}
              disabled={loading}
            >
              Tải lại
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<UserPlus className="h-4 w-4" />}
              onClick={() => setCreateStaffModalOpen(true)}
            >
              Tạo nhân viên
            </Button>
          </div>
        }
      />

      {error !== null ? (
        <ApiProblemAlert error={error} fallback="Thao tác không thành công." />
      ) : null}
      {notice ? <AlertBanner variant="success" message={notice} /> : null}

      {loading && users.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Tổng tài khoản"
              value={users.length}
              hint={`${activeCount} đang hoạt động`}
              icon={Users}
              accent="lime"
            />
            <StatCard
              label="Hội viên"
              value={memberCount}
              hint="Tài khoản member"
              icon={UserCheck}
              accent="sky"
            />
            <StatCard
              label="Huấn luyện viên"
              value={coachCount}
              hint="Đội ngũ coach"
              icon={Shield}
              accent="orange"
            />
            <StatCard
              label="Quản lý & Lễ tân"
              value={staffCount}
              hint="Vận hành trung tâm"
              icon={Shield}
              accent="slate"
            />
          </div>

          <SectionCard
            title={`Danh bạ người dùng (${visibleUsers.length}/${users.length})`}
            subtitle="Chỉ Center Manager được cập nhật vai trò và trạng thái tài khoản."
            noPadding
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--scms-text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Tìm tên, email, SĐT, mã..."
                    aria-label="Tìm kiếm người dùng"
                    className="scms-input w-64 py-2 pl-9 text-xs"
                  />
                </div>
                <select
                  aria-label="Lọc theo vai trò"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="scms-select w-auto py-2 text-xs"
                >
                  <option value="all">Tất cả vai trò</option>
                  {roleOptions.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            }
          >
            {visibleUsers.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Users}
                  title="Không tìm thấy người dùng phù hợp"
                  description="Hãy thử thay đổi từ khóa tìm kiếm hoặc bộ lọc vai trò."
                  action={
                    filter || roleFilter !== 'all' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setFilter('');
                          setRoleFilter('all');
                        }}
                      >
                        Xóa bộ lọc
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <div className="scms-table-wrap rounded-none border-0 border-t border-[var(--scms-border)]">
                <table className="scms-table min-w-[880px]">
                  <thead>
                    <tr>
                      <th className="scms-th">Người dùng</th>
                      <th className="scms-th">Liên hệ</th>
                      <th className="scms-th">Vai trò</th>
                      <th className="scms-th">Trạng thái</th>
                      <th className="scms-th text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleUsers.map((person) => {
                      const isSelf = person.id === currentUser?.id;
                      return (
                        <tr key={person.id} className="scms-tr">
                          <td className="scms-td">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-xs font-extrabold text-[var(--scms-accent-text)]">
                                {getInitials(person.fullName)}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-[var(--scms-text)]">
                                  {person.fullName}
                                  {isSelf ? (
                                    <span className="ml-2 rounded border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--scms-text-secondary)]">
                                      Bạn
                                    </span>
                                  ) : null}
                                </p>
                                <p className="font-mono text-xs text-[var(--scms-text-muted)]">
                                  {person.memberCode ?? person.id.slice(0, 8)}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="scms-td">
                            <p className="font-medium text-[var(--scms-text)]">
                              {person.email ?? '—'}
                            </p>
                            <p className="text-xs text-[var(--scms-text-muted)] tabular-nums">
                              {person.phoneNumber ?? '—'}
                            </p>
                          </td>

                          <td className="scms-td">
                            <select
                              aria-label={`Vai trò ${person.fullName}`}
                              value={person.role}
                              disabled={savingId === person.id || isSelf}
                              onChange={(e) => void changeRole(person, e.target.value)}
                              className="scms-select w-44 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {roleOptions.map((role) => (
                                <option key={role} value={role}>
                                  {ROLE_LABELS[role]}
                                </option>
                              ))}
                            </select>
                            {isSelf ? (
                              <p className="mt-1 text-[11px] text-[var(--scms-text-muted)]">
                                Không thể tự đổi quyền
                              </p>
                            ) : null}
                          </td>

                          <td className="scms-td">
                            <StatusBadge
                              label={person.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                              tone={person.isActive ? 'lime' : 'slate'}
                            />
                          </td>

                          <td className="scms-td text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                leftIcon={<Eye className="h-3.5 w-3.5" />}
                                loading={loadingUserId === person.id}
                                onClick={() => void showDetails(person)}
                              >
                                Chi tiết
                              </Button>

                              {person.isActive ? (
                                <Button
                                  variant="danger"
                                  size="sm"
                                  leftIcon={<Lock className="h-3.5 w-3.5" />}
                                  disabled={savingId === person.id || isSelf}
                                  onClick={() => {
                                    if (
                                      !isSelf &&
                                      window.confirm(
                                        `Xóa mềm tài khoản ${person.fullName}? Tài khoản sẽ bị vô hiệu hóa và dữ liệu lịch sử được giữ lại.`,
                                      )
                                    ) {
                                      void deactivateUser(person);
                                    }
                                  }}
                                >
                                  {savingId === person.id ? 'Đang lưu...' : 'Xóa mềm'}
                                </Button>
                              ) : (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  leftIcon={<Unlock className="h-3.5 w-3.5" />}
                                  disabled={savingId === person.id}
                                  className="border border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] font-semibold text-[var(--scms-success-text)] hover:opacity-90"
                                  onClick={() => void toggleStatus(person)}
                                >
                                  {savingId === person.id ? 'Đang lưu...' : 'Kích hoạt'}
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </>
      )}

      <ModalDialog
        open={createStaffModalOpen}
        onClose={() => setCreateStaffModalOpen(false)}
        title="Tạo tài khoản nhân viên"
        subtitle="Chỉ quản lý trung tâm có thể tạo tài khoản huấn luyện viên hoặc lễ tân. Tài khoản mới không có mật khẩu mặc định."
        maxWidth="lg"
      >
        <form onSubmit={createStaff} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="staff-fullname" className="scms-label">
                Họ tên <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="staff-fullname"
                name="fullName"
                required
                minLength={2}
                maxLength={100}
                placeholder="Trần Minh Quân"
                className="scms-input"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="staff-email" className="scms-label">
                Email <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <input
                id="staff-email"
                name="email"
                type="email"
                required
                maxLength={100}
                placeholder="coach@smartgym.com"
                className="scms-input"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="staff-role" className="scms-label">
                Vai trò <span className="text-[var(--scms-danger)]">*</span>
              </label>
              <select
                id="staff-role"
                name="role"
                defaultValue={USER_ROLES.COACH}
                className="scms-select"
              >
                <option value={USER_ROLES.COACH}>Huấn luyện viên</option>
                <option value={USER_ROLES.RECEPTIONIST}>Lễ tân</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="staff-phone" className="scms-label">
                Số điện thoại
              </label>
              <input
                id="staff-phone"
                name="phoneNumber"
                type="tel"
                pattern="\+?[0-9]{9,15}"
                maxLength={16}
                title="Nhập 9–15 chữ số, có thể bắt đầu bằng +"
                placeholder="0901234567"
                className="scms-input"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="staff-dob" className="scms-label">
                Ngày sinh
              </label>
              <input
                id="staff-dob"
                name="dateOfBirth"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                className="scms-input"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="staff-gender" className="scms-label">
                Giới tính
              </label>
              <select
                id="staff-gender"
                name="gender"
                defaultValue=""
                className="scms-select"
              >
                <option value="">Chưa chọn</option>
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
                <option value="Khác">Khác</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--scms-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              disabled={creatingStaff}
              onClick={() => setCreateStaffModalOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={creatingStaff}
              leftIcon={<UserPlus className="h-4 w-4" />}
            >
              {creatingStaff ? 'Đang tạo...' : 'Tạo nhân viên'}
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={selectedUser !== null}
        onClose={() => {
          setSelectedUser(null);
          setEditingSelectedUser(false);
        }}
        title={
          selectedUser
            ? editingSelectedUser
              ? `Chỉnh sửa: ${selectedUser.fullName}`
              : selectedUser.fullName
            : ''
        }
        subtitle={
          selectedUser
            ? `${ROLE_LABELS[selectedUser.role as UserRole] ?? selectedUser.role} · ${selectedUser.memberCode ?? selectedUser.id}`
            : undefined
        }
        maxWidth="xl"
        footer={
          selectedUser && !editingSelectedUser ? (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setSelectedUser(null);
                  setEditingSelectedUser(false);
                }}
              >
                Đóng
              </Button>
              <Button
                variant="primary"
                leftIcon={<Edit3 className="h-4 w-4" />}
                onClick={() => setEditingSelectedUser(true)}
              >
                Chỉnh sửa hồ sơ
              </Button>
            </div>
          ) : undefined
        }
      >
        {selectedUser ? (
          editingSelectedUser ? (
            <form onSubmit={saveSelectedUser} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="edit-fullname" className="scms-label">
                  Họ tên <span className="text-[var(--scms-danger)]">*</span>
                </label>
                <input
                  id="edit-fullname"
                  name="fullName"
                  required
                  minLength={2}
                  maxLength={100}
                  defaultValue={selectedUser.fullName}
                  className="scms-input"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-email" className="scms-label">
                  Email <span className="text-[var(--scms-danger)]">*</span>
                </label>
                <input
                  id="edit-email"
                  name="email"
                  required
                  type="email"
                  maxLength={255}
                  defaultValue={selectedUser.email ?? ''}
                  className="scms-input"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-phone" className="scms-label">
                  Số điện thoại
                </label>
                <input
                  id="edit-phone"
                  name="phoneNumber"
                  type="tel"
                  pattern="\+?[0-9]{9,15}"
                  defaultValue={selectedUser.phoneNumber ?? ''}
                  className="scms-input"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-dob" className="scms-label">
                  Ngày sinh
                </label>
                <input
                  id="edit-dob"
                  name="dateOfBirth"
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  defaultValue={selectedUser.dateOfBirth?.slice(0, 10) ?? ''}
                  className="scms-input"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-gender" className="scms-label">
                  Giới tính
                </label>
                <select
                  id="edit-gender"
                  name="gender"
                  defaultValue={selectedUser.gender ?? ''}
                  className="scms-select"
                >
                  <option value="">Chưa chọn</option>
                  {selectedUser.gender &&
                  !['Nam', 'Nữ', 'Khác'].includes(selectedUser.gender) ? (
                    <option value={selectedUser.gender}>{selectedUser.gender}</option>
                  ) : null}
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                  <option value="Khác">Khác</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-emergency" className="scms-label">
                  Liên hệ khẩn cấp
                </label>
                <input
                  id="edit-emergency"
                  name="emergencyContact"
                  defaultValue={selectedUser.emergencyContact ?? ''}
                  className="scms-input"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="edit-address" className="scms-label">
                  Địa chỉ
                </label>
                <input
                  id="edit-address"
                  name="address"
                  defaultValue={selectedUser.address ?? ''}
                  className="scms-input"
                />
              </div>

              {selectedUser.role === USER_ROLES.MEMBER ? (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="edit-goal" className="scms-label">
                      Mục tiêu tập luyện
                    </label>
                    <select
                      id="edit-goal"
                      name="trainingGoal"
                      defaultValue={selectedUser.trainingGoal ?? ''}
                      className="scms-select"
                    >
                      <option value="">Chưa chọn</option>
                      {selectedUser.trainingGoal && !catalogOptions?.trainingGoals.some((item) => item.value === selectedUser.trainingGoal) ? <option value={selectedUser.trainingGoal}>{selectedUser.trainingGoal} (giá trị cũ)</option> : null}
                      {(catalogOptions?.trainingGoals ?? []).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="edit-level" className="scms-label">
                      Trình độ
                    </label>
                    <select
                      id="edit-level"
                      name="trainingLevel"
                      defaultValue={selectedUser.trainingLevel ?? ''}
                      className="scms-select"
                    >
                      <option value="">Chưa chọn</option>
                      {selectedUser.trainingLevel && !catalogOptions?.trainingLevels.some((item) => item.value === selectedUser.trainingLevel) ? <option value={selectedUser.trainingLevel}>{selectedUser.trainingLevel} (giá trị cũ)</option> : null}
                      {(catalogOptions?.trainingLevels ?? []).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                  </div>
                </>
              ) : null}

              {selectedUser.role === USER_ROLES.COACH ? (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="edit-spec" className="scms-label">
                      Chuyên môn
                    </label>
                    <input
                      id="edit-spec"
                      name="coachSpecialties"
                      defaultValue={selectedUser.coachSpecialties ?? ''}
                      className="scms-input"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="edit-cert" className="scms-label">
                      Chứng chỉ
                    </label>
                    <input
                      id="edit-cert"
                      name="coachCertifications"
                      defaultValue={selectedUser.coachCertifications ?? ''}
                      className="scms-input"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="edit-exp" className="scms-label">
                      Kinh nghiệm (năm)
                    </label>
                    <input
                      id="edit-exp"
                      name="coachExperienceYears"
                      type="number"
                      min="0"
                      defaultValue={selectedUser.coachExperienceYears ?? ''}
                      className="scms-input tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="edit-bio" className="scms-label">
                      Giới thiệu
                    </label>
                    <textarea
                      id="edit-bio"
                      name="coachBio"
                      rows={3}
                      defaultValue={selectedUser.coachBio ?? ''}
                      className="scms-textarea"
                    />
                  </div>
                </>
              ) : null}

              <div className="flex justify-end gap-2.5 border-t border-[var(--scms-border)] pt-4 sm:col-span-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={savingId === selectedUser.id}
                  onClick={() => setEditingSelectedUser(false)}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={savingId === selectedUser.id}
                >
                  {savingId === selectedUser.id ? 'Đang lưu...' : 'Lưu hồ sơ'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={ROLE_LABELS[selectedUser.role as UserRole] ?? selectedUser.role}
                  tone={ROLE_TONES[selectedUser.role as UserRole] ?? 'slate'}
                />
                <StatusBadge
                  label={selectedUser.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                  tone={selectedUser.isActive ? 'lime' : 'slate'}
                />
              </div>

              <dl className="grid gap-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4 text-sm sm:grid-cols-2">
                {(
                  [
                    ['Email', selectedUser.email],
                    ['Điện thoại', selectedUser.phoneNumber],
                    ['Mã hội viên', selectedUser.memberCode],
                    ['Ngày sinh', selectedUser.dateOfBirth?.slice(0, 10)],
                    ['Giới tính', selectedUser.gender],
                    ['Liên hệ khẩn cấp', selectedUser.emergencyContact],
                    ['Địa chỉ', selectedUser.address],
                    ['Mục tiêu tập luyện', selectedUser.trainingGoal],
                    ['Trình độ', selectedUser.trainingLevel],
                  ] as Array<[string, string | null | undefined]>
                )
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs font-medium text-[var(--scms-text-muted)]">{label}</dt>
                      <dd className="mt-0.5 font-semibold text-[var(--scms-text)]">{value}</dd>
                    </div>
                  ))}
              </dl>

              {selectedUser.role === USER_ROLES.COACH ? (
                <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-orange-border)] bg-[var(--scms-orange-bg)] p-4">
                  <h3 className="text-xs font-bold tracking-wider text-[var(--scms-orange-text)] uppercase">
                    Hồ sơ huấn luyện viên
                  </h3>
                  <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-[var(--scms-text-muted)]">Chuyên môn</dt>
                      <dd className="mt-0.5 font-medium text-[var(--scms-text)]">
                        {selectedUser.coachSpecialties ?? 'Chưa cập nhật'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[var(--scms-text-muted)]">Chứng chỉ</dt>
                      <dd className="mt-0.5 font-medium text-[var(--scms-text)]">
                        {selectedUser.coachCertifications ?? 'Chưa cập nhật'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[var(--scms-text-muted)]">Kinh nghiệm</dt>
                      <dd className="mt-0.5 font-medium text-[var(--scms-text)] tabular-nums">
                        {selectedUser.coachExperienceYears == null
                          ? 'Chưa cập nhật'
                          : `${selectedUser.coachExperienceYears} năm`}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-[var(--scms-text-muted)]">Giới thiệu</dt>
                      <dd className="mt-0.5 whitespace-pre-wrap text-[var(--scms-text-secondary)]">
                        {selectedUser.coachBio ?? 'Chưa cập nhật'}
                      </dd>
                    </div>
                  </dl>
                </div>
              ) : null}
            </div>
          )
        ) : null}
      </ModalDialog>
    </div>
  );
}
