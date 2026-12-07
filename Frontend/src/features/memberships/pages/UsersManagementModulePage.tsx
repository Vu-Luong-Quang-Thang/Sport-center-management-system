import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { ApiProblemAlert } from '@/components/ui/ApiProblemAlert';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useAuth } from '@/features/auth';
import { ROLE_LABELS, USER_ROLES, type UserRole } from '@/lib/roles';
import { membershipApi, type CreateStaffAccount, type UserProfile, type UserProfileUpdate } from '../api/membershipApi';

const roleOptions: UserRole[] = [USER_ROLES.CENTER_MANAGER, USER_ROLES.RECEPTIONIST, USER_ROLES.COACH, USER_ROLES.MEMBER];

export function UsersManagementModulePage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [editingSelectedUser, setEditingSelectedUser] = useState(false);
  const [loadingUserId, setLoadingUserId] = useState<string | null>(null);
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

  useEffect(() => { void load(); }, [load]);

  const changeRole = async (person: UserProfile, role: string) => {
    setSavingId(person.id); setError(null); setNotice(null);
    try {
      await membershipApi.updateUserRole(person.id, role);
      setNotice(`Đã cập nhật vai trò của ${person.fullName}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : 'Không cập nhật được vai trò.');
    } finally { setSavingId(null); }
  };

  const toggleStatus = async (person: UserProfile) => {
    setSavingId(person.id); setError(null); setNotice(null);
    try {
      await membershipApi.updateUserStatus(person.id, !person.isActive);
      setNotice(`Đã ${person.isActive ? 'khóa' : 'kích hoạt'} tài khoản ${person.fullName}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err : 'Không cập nhật được trạng thái.');
    } finally { setSavingId(null); }
  };

  const deactivateUser = async (person: UserProfile) => {
    setSavingId(person.id); setError(null); setNotice(null);
    try {
      await membershipApi.deleteUser(person.id);
      setNotice(`Đã xóa mềm tài khoản ${person.fullName}; dữ liệu lịch sử được giữ lại.`);
      await load();
      if (selectedUser?.id === person.id) setSelectedUser({ ...person, isActive: false });
    } catch (err) {
      setError(err instanceof Error ? err : 'Không thể vô hiệu hóa tài khoản.');
    } finally { setSavingId(null); }
  };

  const showDetails = async (person: UserProfile) => {
    setLoadingUserId(person.id); setError(null);
    try { setSelectedUser(await membershipApi.getUser(person.id)); setEditingSelectedUser(false); }
    catch (err) { setError(err instanceof Error ? err : 'Không tải được hồ sơ người dùng.'); }
    finally { setLoadingUserId(null); }
  };

  const saveSelectedUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedUser) return;
    setError(null); setNotice(null); setSavingId(selectedUser.id);
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '').trim();
    const request: UserProfileUpdate = {
      fullName: value('fullName'), email: value('email') || null, phoneNumber: value('phoneNumber') || null,
      avatarUrl: value('avatarUrl') || null, dateOfBirth: value('dateOfBirth') || null,
      gender: value('gender') || null, emergencyContact: value('emergencyContact') || null,
      address: value('address') || null, trainingGoal: value('trainingGoal') || null,
      trainingLevel: value('trainingLevel') || null,
      coachSpecialties: selectedUser.role === USER_ROLES.COACH ? value('coachSpecialties') || null : null,
      coachCertifications: selectedUser.role === USER_ROLES.COACH ? value('coachCertifications') || null : null,
      coachExperienceYears: selectedUser.role === USER_ROLES.COACH && value('coachExperienceYears')
        ? Number(value('coachExperienceYears')) : null,
      coachBio: selectedUser.role === USER_ROLES.COACH ? value('coachBio') || null : null,
    };
    try {
      const updated = await membershipApi.updateUserProfile(selectedUser.id, request);
      setSelectedUser(updated); setEditingSelectedUser(false);
      setNotice(`Đã cập nhật hồ sơ ${updated.fullName}.`);
      await load();
    } catch (err) { setError(err instanceof Error ? err : 'Không cập nhật được hồ sơ.'); }
    finally { setSavingId(null); }
  };

  const createStaff = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(null); setNotice(null); setCreatingStaff(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const value = (name: string) => String(form.get(name) ?? '').trim();
    const request: CreateStaffAccount = {
      fullName: value('fullName'), email: value('email'),
      role: value('role') as CreateStaffAccount['role'],
      phoneNumber: value('phoneNumber') || null,
      dateOfBirth: value('dateOfBirth') || null, gender: value('gender') || null,
    };
    try {
      const created = await membershipApi.createStaffAccount(request);
      setNotice(`Đã tạo tài khoản ${created.role === USER_ROLES.COACH ? 'huấn luyện viên' : 'lễ tân'} ${created.fullName}. Tài khoản chưa có mật khẩu; hãy dùng Quên mật khẩu với email đã đăng ký để đặt mật khẩu lần đầu.`);
      formElement.reset();
      await load();
    } catch (err) { setError(err instanceof Error ? err : 'Không tạo được tài khoản nhân viên.'); }
    finally { setCreatingStaff(false); }
  };

  const visibleUsers = users.filter((person) =>
    [person.fullName, person.email, person.phoneNumber, person.memberCode, person.role]
      .some((value) => value?.toLocaleLowerCase().includes(filter.toLocaleLowerCase().trim())),
  );

  if (loading && users.length === 0) return <LoadingScreen />;

  return (
    <div className="space-y-5">
      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Flow 1 · Person 2 · Issue #15</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Quản lý người dùng</h1>
        <p className="mt-1 text-sm text-slate-600">Tra cứu danh bạ, điều chỉnh vai trò và trạng thái tài khoản. Backend vẫn xác thực quyền cho từng thao tác.</p>
      </header>

      {error !== null && <ApiProblemAlert error={error} fallback="Thao tác không thành công." />}
      {notice && <AlertBanner variant="success" message={notice} />}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div><h2 className="font-semibold text-slate-900">Danh bạ ({users.length})</h2><p className="text-xs text-slate-500">GET /api/users</p></div>
          <div className="flex gap-2">
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Tìm tên, email, SĐT, mã hội viên..." className="w-72 max-w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <button type="button" onClick={() => void load()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">Tải lại</button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Người dùng</th><th className="px-4 py-3">Liên hệ</th><th className="px-4 py-3">Vai trò</th><th className="px-4 py-3">Trạng thái</th><th className="px-4 py-3">Thao tác</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {visibleUsers.map((person) => {
                const isSelf = person.id === currentUser?.id;
                return <tr key={person.id}>
                  <td className="px-4 py-3"><p className="font-semibold text-slate-900">{person.fullName}</p><p className="font-mono text-xs text-slate-500">{person.memberCode ?? person.id}</p></td>
                  <td className="px-4 py-3 text-slate-600">{person.email ?? '—'}<br />{person.phoneNumber ?? '—'}</td>
                  <td className="px-4 py-3"><select aria-label={`Vai trò ${person.fullName}`} value={person.role} disabled={savingId === person.id || isSelf} onChange={(e) => void changeRole(person, e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm disabled:bg-slate-100">
                    {roleOptions.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                  </select>{isSelf && <p className="mt-1 text-[11px] text-slate-500">Không thể tự đổi quyền</p>}</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${person.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{person.isActive ? 'Đang hoạt động' : 'Đã khóa'}</span></td>
                  <td className="px-4 py-3"><div className="flex flex-wrap gap-2"><button type="button" disabled={loadingUserId === person.id} onClick={() => void showDetails(person)} className="rounded-lg border border-teal-300 px-3 py-1.5 text-xs font-semibold text-teal-800 disabled:opacity-50">{loadingUserId === person.id ? 'Đang tải...' : 'Chi tiết / sửa'}</button>{person.isActive ? <button type="button" disabled={savingId === person.id || isSelf} onClick={() => { if (!isSelf && window.confirm(`Xóa mềm tài khoản ${person.fullName}? Tài khoản sẽ bị vô hiệu hóa và dữ liệu lịch sử được giữ lại.`)) void deactivateUser(person); }} className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 disabled:cursor-not-allowed disabled:opacity-50">{savingId === person.id ? 'Đang lưu...' : 'Xóa mềm'}</button> : <button type="button" disabled={savingId === person.id} onClick={() => void toggleStatus(person)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50">{savingId === person.id ? 'Đang lưu...' : 'Kích hoạt'}</button>}</div></td>
                </tr>;
              })}
              {visibleUsers.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Không tìm thấy người dùng phù hợp.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">Chỉ Center Manager được cập nhật role/status. API hiện không cung cấp phân trang.</p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="font-semibold text-slate-900">Tạo tài khoản nhân viên</h2>
        <p className="mt-1 text-xs text-slate-500">POST /api/users/staff · chỉ Center Manager · chỉ tạo Coach hoặc Receptionist · không đặt mật khẩu mặc định.</p>
        <form onSubmit={createStaff} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-medium text-slate-700">Họ tên *<input name="fullName" required minLength={2} maxLength={100} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
          <label className="text-sm font-medium text-slate-700">Email *<input name="email" type="email" required maxLength={100} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
          <label className="text-sm font-medium text-slate-700">Vai trò *<select name="role" defaultValue={USER_ROLES.COACH} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value={USER_ROLES.COACH}>Huấn luyện viên</option><option value={USER_ROLES.RECEPTIONIST}>Lễ tân</option></select></label>
          <label className="text-sm font-medium text-slate-700">Số điện thoại<input name="phoneNumber" type="tel" pattern="\\+?[0-9]{9,15}" maxLength={16} title="Nhập 9–15 chữ số, có thể bắt đầu bằng +" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
          <label className="text-sm font-medium text-slate-700">Ngày sinh<input name="dateOfBirth" type="date" max={new Date().toISOString().slice(0, 10)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
          <label className="text-sm font-medium text-slate-700">Giới tính<input name="gender" maxLength={20} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
          <div className="flex items-end"><button disabled={creatingStaff} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{creatingStaff ? 'Đang tạo...' : 'Tạo nhân viên'}</button></div>
        </form>
      </section>

      {selectedUser && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedUser(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="user-detail-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
          <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-teal-700">{ROLE_LABELS[selectedUser.role as UserRole] ?? selectedUser.role}</p><h2 id="user-detail-title" className="mt-1 text-xl font-bold text-slate-900">{editingSelectedUser ? 'Chỉnh sửa hồ sơ' : selectedUser.fullName}</h2></div><div className="flex gap-2">{!editingSelectedUser && <button type="button" onClick={() => setEditingSelectedUser(true)} className="rounded-lg border border-teal-300 px-3 py-1.5 text-sm font-semibold text-teal-800">Chỉnh sửa</button>}<button type="button" onClick={() => { setSelectedUser(null); setEditingSelectedUser(false); }} className="rounded-lg border px-3 py-1.5 text-sm">Đóng</button></div></div>
          {editingSelectedUser ? <form onSubmit={saveSelectedUser} className="mt-5 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Họ tên *<input name="fullName" required minLength={2} maxLength={100} defaultValue={selectedUser.fullName} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
            <label className="text-sm font-medium text-slate-700">Email *<input name="email" required type="email" maxLength={255} defaultValue={selectedUser.email ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
            <label className="text-sm font-medium text-slate-700">Số điện thoại<input name="phoneNumber" type="tel" pattern="\\+?[0-9]{9,15}" defaultValue={selectedUser.phoneNumber ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
            <label className="text-sm font-medium text-slate-700">Ngày sinh<input name="dateOfBirth" type="date" max={new Date().toISOString().slice(0, 10)} defaultValue={selectedUser.dateOfBirth?.slice(0, 10) ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
            <label className="text-sm font-medium text-slate-700">Giới tính<input name="gender" maxLength={30} defaultValue={selectedUser.gender ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
            <label className="text-sm font-medium text-slate-700">Liên hệ khẩn cấp<input name="emergencyContact" defaultValue={selectedUser.emergencyContact ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">Địa chỉ<input name="address" defaultValue={selectedUser.address ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
            {selectedUser.role === USER_ROLES.MEMBER && <><label className="text-sm font-medium text-slate-700">Mục tiêu tập luyện<input name="trainingGoal" defaultValue={selectedUser.trainingGoal ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="text-sm font-medium text-slate-700">Trình độ<input name="trainingLevel" defaultValue={selectedUser.trainingLevel ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label></>}
            {selectedUser.role === USER_ROLES.COACH && <><label className="text-sm font-medium text-slate-700">Chuyên môn<input name="coachSpecialties" defaultValue={selectedUser.coachSpecialties ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="text-sm font-medium text-slate-700">Chứng chỉ<input name="coachCertifications" defaultValue={selectedUser.coachCertifications ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="text-sm font-medium text-slate-700">Kinh nghiệm (năm)<input name="coachExperienceYears" type="number" min="0" defaultValue={selectedUser.coachExperienceYears ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="text-sm font-medium text-slate-700 sm:col-span-2">Giới thiệu<textarea name="coachBio" rows={3} defaultValue={selectedUser.coachBio ?? ''} className="mt-1 w-full rounded-lg border px-3 py-2" /></label></>}
            <div className="flex gap-2 sm:col-span-2"><button disabled={savingId === selectedUser.id} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{savingId === selectedUser.id ? 'Đang lưu...' : 'Lưu hồ sơ'}</button><button type="button" onClick={() => setEditingSelectedUser(false)} className="rounded-lg border px-4 py-2 text-sm">Hủy</button></div>
          </form> : <>
          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">{([['Email', selectedUser.email], ['Điện thoại', selectedUser.phoneNumber], ['Mã hội viên', selectedUser.memberCode], ['Ngày sinh', selectedUser.dateOfBirth?.slice(0, 10)], ['Giới tính', selectedUser.gender], ['Liên hệ khẩn cấp', selectedUser.emergencyContact], ['Địa chỉ', selectedUser.address], ['Mục tiêu tập luyện', selectedUser.trainingGoal], ['Trình độ', selectedUser.trainingLevel]] as Array<[string, string | null | undefined]>).filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-0.5 font-medium text-slate-800">{value}</dd></div>)}</dl>
          {selectedUser.role === USER_ROLES.COACH && <div className="mt-5 rounded-xl bg-slate-50 p-4"><h3 className="font-semibold text-slate-900">Hồ sơ huấn luyện viên</h3><dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-slate-500">Chuyên môn</dt><dd>{selectedUser.coachSpecialties ?? 'Chưa cập nhật'}</dd></div><div><dt className="text-xs text-slate-500">Chứng chỉ</dt><dd>{selectedUser.coachCertifications ?? 'Chưa cập nhật'}</dd></div><div><dt className="text-xs text-slate-500">Kinh nghiệm</dt><dd>{selectedUser.coachExperienceYears == null ? 'Chưa cập nhật' : `${selectedUser.coachExperienceYears} năm`}</dd></div><div className="sm:col-span-2"><dt className="text-xs text-slate-500">Giới thiệu</dt><dd className="whitespace-pre-wrap">{selectedUser.coachBio ?? 'Chưa cập nhật'}</dd></div></dl></div>}
          </>}
        </section>
      </div>}
    </div>
  );
}
