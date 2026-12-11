import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Download,
  Loader2,
  LockKeyhole,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  UnlockKeyhole,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiProblemAlert } from '@/components/ui/ApiProblemAlert';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useAuth } from '@/features/auth';
import { ROLE_LABELS, USER_ROLES, normalizeRole, type UserRole } from '@/lib/roles';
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

type DirectoryTab = 'all' | 'member' | 'coach' | 'staff';
const ROWS_PER_PAGE = 10;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ND';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function UsersManagementModulePage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');
  const [activeTab, setActiveTab] = useState<DirectoryTab>('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [editingSelectedUser, setEditingSelectedUser] = useState(false);
  const [loadingUserId, setLoadingUserId] = useState<string | null>(null);

  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [createStaffError, setCreateStaffError] = useState<unknown>(null);

  const [statusConfirmTarget, setStatusConfirmTarget] = useState<{
    person: UserProfile;
    mode: 'deactivate' | 'activate';
  } | null>(null);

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
    setCurrentPage(1);
  }, [filter, statusFilter, activeTab]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (statusConfirmTarget && savingId === null) setStatusConfirmTarget(null);
      else if (showAddStaffModal && !creatingStaff) setShowAddStaffModal(false);
      else if (selectedUser && savingId === null) {
        setSelectedUser(null);
        setEditingSelectedUser(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [creatingStaff, savingId, selectedUser, showAddStaffModal, statusConfirmTarget]);

  const roleCounts = useMemo(() => {
    let member = 0;
    let coach = 0;
    let staff = 0;
    for (const u of users) {
      const normalized = normalizeRole(u.role);
      if (normalized === USER_ROLES.MEMBER) member += 1;
      else if (normalized === USER_ROLES.COACH) coach += 1;
      else staff += 1;
    }
    return { total: users.length, member, coach, staff };
  }, [users]);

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

  const handleConfirmStatusAction = async () => {
    if (!statusConfirmTarget) return;
    const { person, mode } = statusConfirmTarget;
    setSavingId(person.id);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'deactivate') {
        await membershipApi.deleteUser(person.id);
        setNotice(`Đã xóa mềm tài khoản ${person.fullName}; dữ liệu lịch sử được giữ lại.`);
        if (selectedUser?.id === person.id) {
          setSelectedUser({ ...person, isActive: false });
        }
      } else {
        await membershipApi.updateUserStatus(person.id, true);
        setNotice(`Đã kích hoạt tài khoản ${person.fullName}.`);
        if (selectedUser?.id === person.id) {
          setSelectedUser({ ...person, isActive: true });
        }
      }
      setStatusConfirmTarget(null);
      await load();
    } catch (err) {
      setError(
        err instanceof Error
          ? err
          : mode === 'deactivate'
            ? 'Không thể vô hiệu hóa tài khoản.'
            : 'Không cập nhật được trạng thái.',
      );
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
    setCreateStaffError(null);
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
      setShowAddStaffModal(false);
      await load();
    } catch (err) {
      setCreateStaffError(err instanceof Error ? err : 'Không tạo được tài khoản nhân viên.');
    } finally {
      setCreatingStaff(false);
    }
  };

  const visibleUsers = useMemo(() => {
    const keyword = filter.toLocaleLowerCase().trim();
    return users.filter((person) => {
      const normalized = normalizeRole(person.role);
      if (activeTab === 'member' && normalized !== USER_ROLES.MEMBER) return false;
      if (activeTab === 'coach' && normalized !== USER_ROLES.COACH) return false;
      if (
        activeTab === 'staff' &&
        normalized !== USER_ROLES.RECEPTIONIST &&
        normalized !== USER_ROLES.CENTER_MANAGER
      ) {
        return false;
      }
      if (statusFilter === 'active' && !person.isActive) return false;
      if (statusFilter === 'locked' && person.isActive) return false;

      if (!keyword) return true;
      return [person.fullName, person.email, person.phoneNumber, person.memberCode, person.role].some(
        (value) => value?.toLocaleLowerCase().includes(keyword),
      );
    });
  }, [activeTab, filter, statusFilter, users]);

  const totalPages = Math.max(1, Math.ceil(visibleUsers.length / ROWS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = visibleUsers.slice(
    (safePage - 1) * ROWS_PER_PAGE,
    safePage * ROWS_PER_PAGE,
  );

  const handleExportCsv = () => {
    if (visibleUsers.length === 0) {
      setNotice('Không có dữ liệu người dùng phù hợp để xuất CSV.');
      return;
    }
    const headers = ['Họ và tên', 'Mã định danh', 'Email', 'Số điện thoại', 'Vai trò', 'Trạng thái'];
    const rows = visibleUsers.map((u) => [
      u.fullName,
      u.memberCode ?? u.id,
      u.email ?? '',
      u.phoneNumber ?? '',
      ROLE_LABELS[normalizeRole(u.role) ?? USER_ROLES.MEMBER] ?? u.role,
      u.isActive ? 'Đang hoạt động' : 'Đã khóa',
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smartgym-users-${activeTab}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (loading && users.length === 0) return <LoadingScreen />;

  const inputClass =
    'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-[11px] font-extrabold tracking-[1.5px] text-emerald-600 uppercase">
            Flow 1 · Center Manager
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Quản lý người dùng & Nhân sự
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Tra cứu danh bạ hội viên, huấn luyện viên, lễ tân; điều chỉnh vai trò, hồ sơ và trạng thái tài khoản.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Xuất CSV
          </button>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => {
              setCreateStaffError(null);
              setShowAddStaffModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-700"
          >
            <UserPlus className="h-4 w-4" />
            Thêm nhân sự mới
          </button>
        </div>
      </header>

      {error !== null && <ApiProblemAlert error={error} fallback="Thao tác không thành công." />}
      {notice && <AlertBanner variant="success" message={notice} />}

      {/* 4 Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Tổng tài khoản', value: roleCounts.total, sub: 'Toàn hệ thống' },
          { label: 'Hội viên', value: roleCounts.member, sub: 'Role Member' },
          { label: 'Huấn luyện viên', value: roleCounts.coach, sub: 'Role Coach' },
          { label: 'Lễ tân & Quản lý', value: roleCounts.staff, sub: 'Receptionist & Manager' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">{kpi.label}</p>
            <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums sm:text-3xl">
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Role Tabs */}
      <div className="flex flex-wrap gap-6 border-b border-slate-200">
        {(
          [
            { id: 'all', label: `Tất cả (${roleCounts.total})` },
            { id: 'member', label: `Thành viên (${roleCounts.member})` },
            { id: 'coach', label: `Huấn luyện viên (${roleCounts.coach})` },
            { id: 'staff', label: `Nhân sự & Quản lý (${roleCounts.staff})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 text-sm transition-colors ${
              activeTab === tab.id
                ? 'border-b-2 border-emerald-600 font-bold text-emerald-700'
                : 'font-medium text-slate-500 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Tìm tên, email, SĐT, mã hội viên..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Lọc theo trạng thái tài khoản"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'locked')}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
          >
            <option value="all">Trạng thái: Tất cả</option>
            <option value="active">Đang hoạt động</option>
            <option value="locked">Đã khóa</option>
          </select>
        </div>

        <span className="text-xs font-semibold text-slate-500">
          Khớp lọc: <strong className="text-slate-900">{visibleUsers.length}</strong> tài khoản
        </span>
      </div>

      {/* Directory Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3.5">Người dùng</th>
                <th className="px-4 py-3.5">Liên hệ</th>
                <th className="px-4 py-3.5">Vai trò</th>
                <th className="px-4 py-3.5">Trạng thái</th>
                <th className="px-4 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {paginatedUsers.map((person) => {
                const isSelf = person.id === currentUser?.id;
                const normalized = normalizeRole(person.role) ?? person.role;
                return (
                  <tr key={person.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-emerald-300">
                          {getInitials(person.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{person.fullName}</p>
                          <p className="font-mono text-xs text-slate-500">
                            {person.memberCode ?? person.id.slice(0, 8).toUpperCase()}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      <p className="font-medium text-slate-800">{person.email ?? '—'}</p>
                      <p className="mt-0.5">{person.phoneNumber ?? '—'}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        aria-label={`Vai trò ${person.fullName}`}
                        value={normalized}
                        disabled={savingId === person.id || isSelf}
                        onChange={(e) => void changeRole(person, e.target.value)}
                        className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 disabled:bg-slate-100"
                      >
                        {roleOptions.map((role) => (
                          <option key={role} value={role}>
                            {ROLE_LABELS[role]}
                          </option>
                        ))}
                      </select>
                      {isSelf && (
                        <p className="mt-1 text-[11px] text-slate-500">Không thể tự đổi quyền</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          person.isActive
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                            : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                        }`}
                      >
                        {person.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          disabled={loadingUserId === person.id}
                          onClick={() => void showDetails(person)}
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          {loadingUserId === person.id ? 'Đang tải...' : 'Chi tiết / Sửa'}
                        </button>
                        {person.isActive ? (
                          <button
                            type="button"
                            disabled={savingId === person.id || isSelf}
                            onClick={() =>
                              setStatusConfirmTarget({ person, mode: 'deactivate' })
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <LockKeyhole className="h-3.5 w-3.5" />
                            Xóa mềm
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={savingId === person.id}
                            onClick={() =>
                              setStatusConfirmTarget({ person, mode: 'activate' })
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                          >
                            <UnlockKeyhole className="h-3.5 w-3.5" />
                            Kích hoạt
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {visibleUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-14 text-center">
                    <Users className="mx-auto h-10 w-10 text-slate-300" />
                    <p className="mt-3 text-sm font-bold text-slate-800">
                      Không tìm thấy người dùng phù hợp
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Thử thay đổi từ khóa tìm kiếm hoặc chuyển sang tab vai trò khác.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
          <p className="text-xs text-slate-500">
            Hiển thị{' '}
            {visibleUsers.length === 0 ? 0 : (safePage - 1) * ROWS_PER_PAGE + 1}–
            {Math.min(safePage * ROWS_PER_PAGE, visibleUsers.length)} trong {visibleUsers.length}{' '}
            tài khoản · Chỉ Center Manager được cập nhật vai trò/trạng thái.
          </p>
          {totalPages > 1 ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                ‹ Trước
              </button>
              <span className="px-2 text-xs font-semibold text-slate-700">
                Trang {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Sau ›
              </button>
            </div>
          ) : null}
        </div>
      </section>

      {/* Add Staff Modal */}
      {showAddStaffModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !creatingStaff) setShowAddStaffModal(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-staff-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-bold tracking-wider text-emerald-700 uppercase">
                  Tạo nhân sự nội bộ
                </p>
                <h2 id="add-staff-title" className="mt-0.5 text-xl font-bold text-slate-900">
                  Thêm tài khoản nhân viên mới
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Tài khoản mới không có mật khẩu mặc định; nhân sự dùng tính năng Quên mật khẩu để đặt mật khẩu lần đầu.
                </p>
              </div>
              <button
                type="button"
                disabled={creatingStaff}
                onClick={() => setShowAddStaffModal(false)}
                aria-label="Đóng hộp thoại tạo nhân sự"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {createStaffError !== null ? (
              <div className="mt-4">
                <ApiProblemAlert
                  error={createStaffError}
                  fallback="Không tạo được tài khoản nhân viên."
                />
              </div>
            ) : null}

            <form onSubmit={createStaff} className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">
                Họ tên *
                <input name="fullName" required minLength={2} maxLength={100} className={inputClass} />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Email *
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={100}
                  className={inputClass}
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Vai trò *
                <select name="role" defaultValue={USER_ROLES.COACH} className={inputClass}>
                  <option value={USER_ROLES.COACH}>Huấn luyện viên</option>
                  <option value={USER_ROLES.RECEPTIONIST}>Lễ tân</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Số điện thoại
                <input
                  name="phoneNumber"
                  type="tel"
                  pattern="\+?[0-9]{9,15}"
                  maxLength={16}
                  title="Nhập 9–15 chữ số, có thể bắt đầu bằng +"
                  className={inputClass}
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Ngày sinh
                <input
                  name="dateOfBirth"
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  className={inputClass}
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Giới tính
                <input name="gender" maxLength={20} className={inputClass} />
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 sm:col-span-2">
                <button
                  type="button"
                  disabled={creatingStaff}
                  onClick={() => setShowAddStaffModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creatingStaff}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {creatingStaff ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  {creatingStaff ? 'Đang tạo...' : 'Tạo nhân viên'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {/* Status Confirmation Modal */}
      {statusConfirmTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && savingId === null) setStatusConfirmTarget(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-status-confirm-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p
                  className={`text-xs font-bold tracking-wider uppercase ${
                    statusConfirmTarget.mode === 'deactivate' ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  Xác nhận trạng thái tài khoản
                </p>
                <h2 id="user-status-confirm-title" className="mt-0.5 text-lg font-bold text-slate-900">
                  {statusConfirmTarget.mode === 'deactivate'
                    ? 'Xóa mềm & khóa tài khoản?'
                    : 'Kích hoạt lại tài khoản?'}
                </h2>
              </div>
              <button
                type="button"
                disabled={savingId !== null}
                onClick={() => setStatusConfirmTarget(null)}
                aria-label="Đóng xác nhận"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              {statusConfirmTarget.mode === 'deactivate' ? (
                <>
                  Tài khoản <strong className="text-slate-900">{statusConfirmTarget.person.fullName}</strong> sẽ bị
                  vô hiệu hóa (xóa mềm). Dữ liệu lịch sử, hóa đơn và điểm danh vẫn được bảo toàn.
                </>
              ) : (
                <>
                  Tài khoản <strong className="text-slate-900">{statusConfirmTarget.person.fullName}</strong> sẽ được
                  mở khóa và có thể đăng nhập lại bình thường.
                </>
              )}
            </p>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={savingId !== null}
                onClick={() => setStatusConfirmTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={savingId !== null}
                onClick={() => void handleConfirmStatusAction()}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-60 ${
                  statusConfirmTarget.mode === 'deactivate'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {savingId !== null ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {savingId !== null
                  ? 'Đang xử lý...'
                  : statusConfirmTarget.mode === 'deactivate'
                    ? 'Xác nhận xóa mềm'
                    : 'Xác nhận kích hoạt'}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {/* Detail & Edit User Modal */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1px]"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && savingId === null) {
              setSelectedUser(null);
              setEditingSelectedUser(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-detail-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-emerald-700 uppercase">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {ROLE_LABELS[normalizeRole(selectedUser.role) ?? USER_ROLES.MEMBER] ??
                    selectedUser.role}
                </p>
                <h2 id="user-detail-title" className="mt-1 text-xl font-bold text-slate-900">
                  {editingSelectedUser ? `Chỉnh sửa: ${selectedUser.fullName}` : selectedUser.fullName}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {!editingSelectedUser && (
                  <button
                    type="button"
                    onClick={() => setEditingSelectedUser(true)}
                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                  >
                    Chỉnh sửa
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUser(null);
                    setEditingSelectedUser(false);
                  }}
                  aria-label="Đóng hồ sơ người dùng"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {editingSelectedUser ? (
              <form onSubmit={saveSelectedUser} className="mt-5 grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">
                  Họ tên *
                  <input
                    name="fullName"
                    required
                    minLength={2}
                    maxLength={100}
                    defaultValue={selectedUser.fullName}
                    className={inputClass}
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Email *
                  <input
                    name="email"
                    required
                    type="email"
                    maxLength={255}
                    defaultValue={selectedUser.email ?? ''}
                    className={inputClass}
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Số điện thoại
                  <input
                    name="phoneNumber"
                    type="tel"
                    pattern="\+?[0-9]{9,15}"
                    defaultValue={selectedUser.phoneNumber ?? ''}
                    className={inputClass}
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Ngày sinh
                  <input
                    name="dateOfBirth"
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                    defaultValue={selectedUser.dateOfBirth?.slice(0, 10) ?? ''}
                    className={inputClass}
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Giới tính
                  <input name="gender" maxLength={30} defaultValue={selectedUser.gender ?? ''} className={inputClass} />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Liên hệ khẩn cấp
                  <input
                    name="emergencyContact"
                    defaultValue={selectedUser.emergencyContact ?? ''}
                    className={inputClass}
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  Địa chỉ
                  <input name="address" defaultValue={selectedUser.address ?? ''} className={inputClass} />
                </label>
                {selectedUser.role === USER_ROLES.MEMBER && (
                  <>
                    <label className="text-xs font-semibold text-slate-700">
                      Mục tiêu tập luyện
                      <input
                        name="trainingGoal"
                        defaultValue={selectedUser.trainingGoal ?? ''}
                        className={inputClass}
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Trình độ
                      <input
                        name="trainingLevel"
                        defaultValue={selectedUser.trainingLevel ?? ''}
                        className={inputClass}
                      />
                    </label>
                  </>
                )}
                {selectedUser.role === USER_ROLES.COACH && (
                  <>
                    <label className="text-xs font-semibold text-slate-700">
                      Chuyên môn
                      <input
                        name="coachSpecialties"
                        defaultValue={selectedUser.coachSpecialties ?? ''}
                        className={inputClass}
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Chứng chỉ
                      <input
                        name="coachCertifications"
                        defaultValue={selectedUser.coachCertifications ?? ''}
                        className={inputClass}
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Kinh nghiệm (năm)
                      <input
                        name="coachExperienceYears"
                        type="number"
                        min="0"
                        defaultValue={selectedUser.coachExperienceYears ?? ''}
                        className={inputClass}
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                      Giới thiệu
                      <textarea
                        name="coachBio"
                        rows={3}
                        defaultValue={selectedUser.coachBio ?? ''}
                        className={inputClass}
                      />
                    </label>
                  </>
                )}
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => setEditingSelectedUser(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                  <button
                    disabled={savingId === selectedUser.id}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {savingId === selectedUser.id ? 'Đang lưu...' : 'Lưu hồ sơ'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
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
                      <div key={label} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                        <dt className="text-xs text-slate-500">{label}</dt>
                        <dd className="mt-0.5 font-semibold text-slate-800">{value}</dd>
                      </div>
                    ))}
                </dl>
                {selectedUser.role === USER_ROLES.COACH && (
                  <div className="mt-5 rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-4">
                    <h3 className="font-bold text-slate-900">Hồ sơ huấn luyện viên</h3>
                    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-slate-500">Chuyên môn</dt>
                        <dd className="font-medium text-slate-800">
                          {selectedUser.coachSpecialties ?? 'Chưa cập nhật'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Chứng chỉ</dt>
                        <dd className="font-medium text-slate-800">
                          {selectedUser.coachCertifications ?? 'Chưa cập nhật'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Kinh nghiệm</dt>
                        <dd className="font-medium text-slate-800">
                          {selectedUser.coachExperienceYears == null
                            ? 'Chưa cập nhật'
                            : `${selectedUser.coachExperienceYears} năm`}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-slate-500">Giới thiệu</dt>
                        <dd className="whitespace-pre-wrap text-slate-700">
                          {selectedUser.coachBio ?? 'Chưa cập nhật'}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
