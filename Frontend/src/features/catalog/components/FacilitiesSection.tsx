import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Building2,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { catalogApi } from '../api/catalogApi';
import type { FacilityItem, FacilityWritePayload } from '../types/catalog';
import { getErrorMessage } from './catalogFormatters';

interface FacilitiesSectionProps {
  isManager: boolean;
  onDataChanged: () => void;
}

interface FacilityFormState {
  name: string;
  address: string;
  hotline: string;
  imageUrl: string;
  isActive: boolean;
}

const EMPTY_FORM: FacilityFormState = {
  name: '',
  address: '',
  hotline: '',
  imageUrl: '',
  isActive: true,
};

export function FacilitiesSection({ isManager, onDataChanged }: FacilitiesSectionProps) {
  const [facilities, setFacilities] = useState<FacilityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success' | 'info'; message: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingFacility, setEditingFacility] = useState<FacilityItem | null>(null);
  const [form, setForm] = useState<FacilityFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadFacilities = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const data = await catalogApi.getFacilities(isManager && includeInactive);
      setFacilities(data);
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể tải danh sách cơ sở / phòng tập.'),
      });
    } finally {
      setLoading(false);
    }
  }, [includeInactive, isManager]);

  useEffect(() => {
    void loadFacilities();
  }, [loadFacilities]);

  const filteredFacilities = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return facilities;
    return facilities.filter(
      (f) =>
        f.name.toLowerCase().includes(keyword) ||
        f.address.toLowerCase().includes(keyword) ||
        (f.hotline ?? '').toLowerCase().includes(keyword),
    );
  }, [facilities, search]);

  const openCreateModal = () => {
    setEditingFacility(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (facility: FacilityItem) => {
    setEditingFacility(facility);
    setForm({
      name: facility.name,
      address: facility.address === 'Chưa cập nhật' ? '' : facility.address,
      hotline: facility.hotline ?? '',
      imageUrl: facility.imageUrl ?? '',
      isActive: facility.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setFormError('Tên cơ sở không được để trống.');
      return;
    }
    if (trimmedName.length > 200) {
      setFormError('Tên cơ sở không được vượt quá 200 ký tự.');
      return;
    }
    if (form.hotline.trim().length > 50) {
      setFormError('Số hotline không được vượt quá 50 ký tự.');
      return;
    }

    const payload: FacilityWritePayload = {
      name: trimmedName,
      address: form.address.trim() || null,
      hotline: form.hotline.trim() || null,
      imageUrl: form.imageUrl.trim() || null,
      isActive: form.isActive,
    };

    setSaving(true);
    setFormError(null);
    try {
      if (editingFacility) {
        await catalogApi.updateFacility(editingFacility.id, payload);
        setFeedback({ variant: 'success', message: `Đã cập nhật cơ sở "${trimmedName}".` });
      } else {
        await catalogApi.createFacility(payload);
        setFeedback({ variant: 'success', message: `Đã thêm cơ sở mới "${trimmedName}".` });
      }
      setModalOpen(false);
      await loadFacilities();
      onDataChanged();
    } catch (error) {
      setFormError(getErrorMessage(error, 'Lưu thông tin cơ sở thất bại.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (facility: FacilityItem) => {
    setBusyId(facility.id);
    setFeedback(null);
    try {
      if (facility.isActive) {
        await catalogApi.deactivateFacility(facility.id);
        setFeedback({ variant: 'success', message: `Đã ngừng hoạt động cơ sở "${facility.name}".` });
      } else {
        await catalogApi.reactivateFacility(facility.id);
        setFeedback({ variant: 'success', message: `Đã kích hoạt lại cơ sở "${facility.name}".` });
      }
      await loadFacilities();
      onDataChanged();
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể thay đổi trạng thái cơ sở.'),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (facility: FacilityItem) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa cơ sở "${facility.name}"?\n(Nếu cơ sở đã từng có lớp học hoặc gói đăng ký, hệ thống sẽ chuyển sang ngừng hoạt động để bảo toàn dữ liệu.)`,
    );
    if (!confirmed) return;

    setBusyId(facility.id);
    setFeedback(null);
    try {
      const result = await catalogApi.deleteFacility(facility.id);
      setFeedback({
        variant: result.softDisabled ? 'info' : 'success',
        message: result.softDisabled
          ? `Cơ sở "${facility.name}" có dữ liệu liên kết nên đã được chuyển sang trạng thái ngừng hoạt động.`
          : `Đã xóa vĩnh viễn cơ sở "${facility.name}".`,
      });
      await loadFacilities();
      onDataChanged();
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể xóa cơ sở.'),
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên, địa chỉ, hotline cơ sở..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          {isManager ? (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => setIncludeInactive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Hiện cơ sở ngừng hoạt động
            </label>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadFacilities()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Tải lại
          </button>

          {isManager ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" />
              Thêm cơ sở
            </button>
          ) : null}
        </div>
      </div>

      {feedback ? <AlertBanner variant={feedback.variant} message={feedback.message} /> : null}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Đang tải danh sách cơ sở...
        </div>
      ) : filteredFacilities.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Building2 className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">Không tìm thấy cơ sở phù hợp</p>
          <p className="mt-1 text-xs text-slate-500">
            Thử đổi từ khóa tìm kiếm hoặc tạo mới một chi nhánh/phòng tập.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredFacilities.map((facility) => {
            const isBusy = busyId === facility.id;
            return (
              <article
                key={facility.id}
                className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-xs transition-all hover:shadow-md ${
                  facility.isActive ? 'border-slate-200' : 'border-amber-200 bg-amber-50/20'
                }`}
              >
                {facility.imageUrl ? (
                  <div className="relative h-36 overflow-hidden bg-slate-900">
                    <img
                      src={facility.imageUrl}
                      alt={facility.name}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null}

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                          <Building2 className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-slate-900">{facility.name}</h3>
                          <span
                            className={`mt-1 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              facility.isActive
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                            }`}
                          >
                            {facility.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}
                          </span>
                        </div>
                      </div>

                      {isManager ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(facility)}
                            disabled={isBusy}
                            title="Chỉnh sửa"
                            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(facility)}
                            disabled={isBusy}
                            title={facility.isActive ? 'Ngừng hoạt động' : 'Kích hoạt lại'}
                            className={`rounded-lg p-1.5 transition-colors disabled:opacity-40 ${
                              facility.isActive
                                ? 'text-amber-600 hover:bg-amber-50'
                                : 'text-emerald-600 hover:bg-emerald-50'
                            }`}
                          >
                            <Power className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(facility)}
                            disabled={isBusy}
                            title="Xóa cơ sở"
                            className="rounded-lg p-1.5 text-rose-500 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-4 space-y-2 text-xs text-slate-600">
                      <p className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="leading-relaxed">{facility.address}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Phone className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{facility.hotline || 'Chưa cập nhật hotline'}</span>
                      </p>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Facility Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingFacility ? 'Chỉnh sửa cơ sở / phòng tập' : 'Thêm cơ sở / phòng tập mới'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {formError ? <AlertBanner variant="error" message={formError} /> : null}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tên cơ sở / phòng tập <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="VD: SmartGym Central — Quận 1"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Địa chỉ</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                  placeholder="Số nhà, đường, quận/huyện, thành phố..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Hotline</label>
                <input
                  type="text"
                  maxLength={50}
                  value={form.hotline}
                  onChange={(e) => setForm((prev) => ({ ...prev, hotline: e.target.value }))}
                  placeholder="VD: 028-3822-1001"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Link ảnh cơ sở (tùy chọn)
                </label>
                <input
                  type="url"
                  value={form.imageUrl}
                  onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {editingFacility ? (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Cơ sở đang hoạt động
                </label>
              ) : null}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  {editingFacility ? 'Lưu thay đổi' : 'Tạo cơ sở'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
