import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Building2,
  DoorOpen,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  ModalDialog,
  SkeletonCard,
  StatusBadge,
} from '@/components/ui';
import { catalogApi } from '../api/catalogApi';
import type { FacilityItem, FacilityWritePayload } from '../types/catalog';
import { getErrorMessage } from './catalogFormatters';
import { FacilityDetailPanel } from './FacilityDetailPanel';

interface FacilitiesSectionProps {
  isManager: boolean;
  isMember?: boolean;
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

export function FacilitiesSection({
  isManager,
  isMember = false,
  onDataChanged,
}: FacilitiesSectionProps) {
  const [facilities, setFacilities] = useState<FacilityItem[]>([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null);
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
      setSelectedFacilityId((prev) =>
        prev && data.some((f) => f.id === prev) ? prev : data[0]?.id ?? null,
      );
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

  const selectedFacility = useMemo(
    () =>
      filteredFacilities.find((f) => f.id === selectedFacilityId) ??
      facilities.find((f) => f.id === selectedFacilityId) ??
      filteredFacilities[0] ??
      null,
    [facilities, filteredFacilities, selectedFacilityId],
  );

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
      {/* Toolbar */}
      <div className="scms-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--scms-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên, địa chỉ, hotline cơ sở..."
              aria-label="Tìm kiếm cơ sở"
              className="scms-input pl-10"
            />
          </div>

          {isManager ? (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3.5 py-2.5 text-xs font-medium text-[var(--scms-text-secondary)] transition-colors hover:border-[var(--scms-border-strong)] hover:text-[var(--scms-text)]">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => setIncludeInactive(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--scms-accent-hover)]"
              />
              Hiện cơ sở ngừng hoạt động
            </label>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadFacilities()}
            disabled={loading}
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
          >
            Tải lại
          </Button>

          {isManager ? (
            <Button
              variant="primary"
              size="sm"
              onClick={openCreateModal}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Thêm cơ sở
            </Button>
          ) : null}
        </div>
      </div>

      {feedback ? <AlertBanner variant={feedback.variant} message={feedback.message} /> : null}

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </div>
      ) : filteredFacilities.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Không tìm thấy cơ sở phù hợp"
          description="Thử đổi từ khóa tìm kiếm hoặc tạo mới một chi nhánh/phòng tập."
          action={
            isManager ? (
              <Button variant="primary" size="sm" onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
                Thêm cơ sở mới
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            {filteredFacilities.map((facility) => {
              const isBusy = busyId === facility.id;
              const isSelected = selectedFacility?.id === facility.id;
              return (
                <article
                  key={facility.id}
                  className={`scms-card-interactive flex flex-col justify-between overflow-hidden ${
                    isSelected
                      ? 'border-[var(--scms-accent-border)] ring-1 ring-[var(--scms-accent-border)]'
                      : facility.isActive
                        ? ''
                        : 'border-[var(--scms-warn-border)]'
                  }`}
                >
                {facility.imageUrl ? (
                  <div className="relative h-40 overflow-hidden bg-[#0A0806]">
                    <img
                      src={facility.imageUrl}
                      alt={facility.name}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className={`h-full w-full object-cover ${facility.isActive ? '' : 'opacity-60 grayscale'}`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0806]/75 via-transparent to-transparent" />
                  </div>
                ) : null}

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-accent-text)]">
                          <Building2 className="h-5 w-5" />
                        </div>
                        <div>
                          <h3
                            className={`text-[var(--scms-text)] ${
                              isMember
                                ? 'font-display text-xl font-extrabold uppercase'
                                : 'text-base font-bold'
                            }`}
                          >
                            {facility.name}
                          </h3>
                          <div className="mt-1">
                            <StatusBadge
                              label={facility.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}
                              tone={facility.isActive ? 'lime' : 'amber'}
                            />
                          </div>
                        </div>
                      </div>

                      {isManager ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(facility)}
                            disabled={isBusy}
                            title="Chỉnh sửa"
                            aria-label={`Chỉnh sửa ${facility.name}`}
                            className="rounded-[var(--scms-radius-btn)] p-2 text-[var(--scms-text-muted)] transition-colors hover:bg-[var(--scms-surface-alt)] hover:text-[var(--scms-text)] disabled:opacity-40"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(facility)}
                            disabled={isBusy}
                            title={facility.isActive ? 'Ngừng hoạt động' : 'Kích hoạt lại'}
                            aria-label={facility.isActive ? `Ngừng hoạt động ${facility.name}` : `Kích hoạt lại ${facility.name}`}
                            className={`rounded-[var(--scms-radius-btn)] p-2 transition-colors disabled:opacity-40 ${
                              facility.isActive
                                ? 'text-[var(--scms-warn-text)] hover:bg-[var(--scms-warn-bg)]'
                                : 'text-[var(--scms-success-text)] hover:bg-[var(--scms-success-bg)]'
                            }`}
                          >
                            <Power className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(facility)}
                            disabled={isBusy}
                            title="Xóa cơ sở"
                            aria-label={`Xóa cơ sở ${facility.name}`}
                            className="rounded-[var(--scms-radius-btn)] p-2 text-[var(--scms-danger-text)] transition-colors hover:bg-[var(--scms-danger-bg)] disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-4 space-y-2 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3.5 text-xs text-[var(--scms-text-secondary)]">
                      <p className="flex items-start gap-2.5">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--scms-accent-text)]" />
                        <span className="leading-relaxed">{facility.address}</span>
                      </p>
                      <p className="flex items-center gap-2.5">
                        <Phone className="h-4 w-4 shrink-0 text-[var(--scms-info-text)]" />
                        <span className="font-mono text-xs text-[var(--scms-text-secondary)]">
                          {facility.hotline || 'Chưa cập nhật hotline'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--scms-border)] pt-3">
                    <span className="text-[11px] font-medium text-[var(--scms-text-muted)]">
                      {isSelected ? 'Đang xem phòng & bộ môn của cơ sở này' : 'Chọn để xem phòng tập & bộ môn'}
                    </span>
                    <Button
                      variant={isSelected ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setSelectedFacilityId(facility.id)}
                      leftIcon={<DoorOpen className="h-3.5 w-3.5" />}
                    >
                      {isSelected ? 'Đang chọn' : 'Phòng & Bộ môn'}
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
          </div>

          {selectedFacility ? (
            <FacilityDetailPanel
              facility={selectedFacility}
              isManager={isManager}
              onDataChanged={onDataChanged}
            />
          ) : null}
        </div>
      )}

      {/* Create / Edit Facility Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingFacility ? 'Chỉnh sửa cơ sở / phòng tập' : 'Thêm cơ sở / phòng tập mới'}
        subtitle="Cập nhật địa chỉ chi nhánh, hotline liên hệ và ảnh nhận diện."
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? <AlertBanner variant="error" message={formError} /> : null}

          <div>
            <label htmlFor="facility-name" className="scms-label mb-1.5">
              Tên cơ sở / phòng tập <span className="text-[var(--scms-danger)]">*</span>
            </label>
            <input
              id="facility-name"
              type="text"
              required
              maxLength={200}
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="VD: SmartGym Central — Quận 1"
              className="scms-input"
            />
          </div>

          <div>
            <label htmlFor="facility-address" className="scms-label mb-1.5">
              Địa chỉ
            </label>
            <input
              id="facility-address"
              type="text"
              value={form.address}
              onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
              placeholder="Số nhà, đường, quận/huyện, thành phố..."
              className="scms-input"
            />
          </div>

          <div>
            <label htmlFor="facility-hotline" className="scms-label mb-1.5">
              Hotline
            </label>
            <input
              id="facility-hotline"
              type="text"
              maxLength={50}
              value={form.hotline}
              onChange={(e) => setForm((prev) => ({ ...prev, hotline: e.target.value }))}
              placeholder="VD: 028-3822-1001"
              className="scms-input"
            />
          </div>

          <div>
            <label htmlFor="facility-image" className="scms-label mb-1.5">
              Link ảnh cơ sở (tùy chọn)
            </label>
            <input
              id="facility-image"
              type="url"
              value={form.imageUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
              placeholder="https://..."
              className="scms-input"
            />
          </div>

          {editingFacility ? (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--scms-text-secondary)]">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="h-4 w-4 rounded accent-[var(--scms-accent-hover)]"
              />
              Cơ sở đang hoạt động
            </label>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[var(--scms-border)] pt-4">
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={saving}>
              {editingFacility ? 'Lưu thay đổi' : 'Tạo cơ sở'}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
