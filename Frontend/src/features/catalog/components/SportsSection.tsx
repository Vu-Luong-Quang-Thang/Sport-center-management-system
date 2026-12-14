import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Dumbbell,
  Eye,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  ModalDialog,
  SkeletonBlock,
  SkeletonCard,
  StatusBadge,
} from '@/components/ui';
import { catalogApi } from '../api/catalogApi';
import type {
  SportCoachSummary,
  SportItem,
  SportPricingResponse,
  SportWritePayload,
} from '../types/catalog';
import {
  formatPackageTypeLabel,
  formatVnd,
  getErrorMessage,
  getPackageTypeTone,
  resolveSportImage,
} from './catalogFormatters';

interface SportsSectionProps {
  isManager: boolean;
  isMember?: boolean;
  onDataChanged: () => void;
}

interface SportFormState {
  name: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
  supportsPrivateClass: boolean;
  requiresPrivateClass: boolean;
}

const EMPTY_FORM: SportFormState = {
  name: '',
  description: '',
  imageUrl: '',
  isActive: true,
  supportsPrivateClass: false,
  requiresPrivateClass: false,
};

export function SportsSection({ isManager, isMember = false, onDataChanged }: SportsSectionProps) {
  const [sports, setSports] = useState<SportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success' | 'info'; message: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSport, setEditingSport] = useState<SportItem | null>(null);
  const [form, setForm] = useState<SportFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Detail modal state (pricing + coaches)
  const [detailSport, setDetailSport] = useState<SportItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailPricing, setDetailPricing] = useState<SportPricingResponse | null>(null);
  const [detailCoaches, setDetailCoaches] = useState<SportCoachSummary[]>([]);

  const loadSports = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const data = await catalogApi.getSports(isManager && includeInactive);
      setSports(data);
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể tải danh sách bộ môn thể thao.'),
      });
    } finally {
      setLoading(false);
    }
  }, [includeInactive, isManager]);

  useEffect(() => {
    void loadSports();
  }, [loadSports]);

  const filteredSports = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return sports;
    return sports.filter(
      (s) =>
        s.name.toLowerCase().includes(keyword) ||
        (s.description ?? '').toLowerCase().includes(keyword),
    );
  }, [search, sports]);

  const openCreateModal = () => {
    setEditingSport(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (sport: SportItem) => {
    setEditingSport(sport);
    setForm({
      name: sport.name,
      description: sport.description ?? '',
      imageUrl: sport.imageUrl ?? '',
      isActive: sport.isActive,
      supportsPrivateClass: sport.supportsPrivateClass,
      requiresPrivateClass: sport.requiresPrivateClass,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setFormError('Tên bộ môn không được để trống.');
      return;
    }
    if (trimmedName.length > 200) {
      setFormError('Tên bộ môn không được vượt quá 200 ký tự.');
      return;
    }

    const payload: SportWritePayload = {
      name: trimmedName,
      description: form.description.trim() || null,
      imageUrl: form.imageUrl.trim() || null,
      isActive: form.isActive,
      supportsPrivateClass: form.requiresPrivateClass || form.supportsPrivateClass,
      requiresPrivateClass: form.requiresPrivateClass,
    };

    setSaving(true);
    setFormError(null);
    try {
      if (editingSport) {
        await catalogApi.updateSport(editingSport.id, payload);
        setFeedback({ variant: 'success', message: `Đã cập nhật bộ môn "${trimmedName}".` });
      } else {
        await catalogApi.createSport(payload);
        setFeedback({ variant: 'success', message: `Đã thêm bộ môn mới "${trimmedName}".` });
      }
      setModalOpen(false);
      await loadSports();
      onDataChanged();
    } catch (error) {
      setFormError(getErrorMessage(error, 'Lưu thông tin bộ môn thất bại.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (sport: SportItem) => {
    setBusyId(sport.id);
    setFeedback(null);
    try {
      if (sport.isActive) {
        await catalogApi.deactivateSport(sport.id);
        setFeedback({ variant: 'success', message: `Đã ngừng hoạt động bộ môn "${sport.name}".` });
      } else {
        await catalogApi.reactivateSport(sport.id);
        setFeedback({ variant: 'success', message: `Đã kích hoạt lại bộ môn "${sport.name}".` });
      }
      await loadSports();
      onDataChanged();
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể thay đổi trạng thái bộ môn.'),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (sport: SportItem) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa bộ môn "${sport.name}"?\n(Nếu đã có dữ liệu lịch sử, hệ thống sẽ tự chuyển sang ngừng hoạt động để bảo toàn dữ liệu.)`,
    );
    if (!confirmed) return;

    setBusyId(sport.id);
    setFeedback(null);
    try {
      const result = await catalogApi.deleteSport(sport.id);
      setFeedback({
        variant: result.softDisabled ? 'info' : 'success',
        message: result.softDisabled
          ? `Bộ môn "${sport.name}" có dữ liệu liên kết nên đã được chuyển sang trạng thái ngừng hoạt động.`
          : `Đã xóa vĩnh viễn bộ môn "${sport.name}".`,
      });
      await loadSports();
      onDataChanged();
    } catch (error) {
      setFeedback({
        variant: 'error',
        message: getErrorMessage(error, 'Không thể xóa bộ môn.'),
      });
    } finally {
      setBusyId(null);
    }
  };

  const openDetailModal = async (sport: SportItem) => {
    setDetailSport(sport);
    setDetailLoading(true);
    setDetailError(null);
    setDetailPricing(null);
    setDetailCoaches([]);

    try {
      const [pricingResult, coachesResult] = await Promise.all([
        sport.isActive ? catalogApi.getSportPricing(sport.id) : Promise.resolve(null),
        catalogApi.getSportCoaches(sport.id, isManager),
      ]);
      setDetailPricing(pricingResult);
      setDetailCoaches(coachesResult);
    } catch (error) {
      setDetailError(getErrorMessage(error, 'Không thể tải thông tin bảng giá và huấn luyện viên.'));
    } finally {
      setDetailLoading(false);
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
              placeholder="Tìm tên hoặc mô tả bộ môn..."
              aria-label="Tìm kiếm bộ môn"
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
              Hiện bộ môn ngừng hoạt động
            </label>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadSports()}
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
              Thêm bộ môn
            </Button>
          ) : null}
        </div>
      </div>

      {feedback ? <AlertBanner variant={feedback.variant} message={feedback.message} /> : null}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </div>
      ) : filteredSports.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="Không tìm thấy bộ môn phù hợp"
          description="Thử đổi từ khóa tìm kiếm hoặc thêm mới bộ môn thể thao cho trung tâm."
          action={
            isManager ? (
              <Button variant="primary" size="sm" onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
                Thêm bộ môn mới
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSports.map((sport, index) => {
            const isBusy = busyId === sport.id;
            const indexLabel = String(index + 1).padStart(2, '0');
            return (
              <article
                key={sport.id}
                className={`scms-card-interactive group flex flex-col overflow-hidden ${
                  sport.isActive ? '' : 'border-[var(--scms-warn-border)]'
                }`}
              >
                <div className="relative h-44 overflow-hidden bg-[#0A0806]">
                  <img
                    src={resolveSportImage(sport.name, sport.imageUrl, index)}
                    alt={sport.name}
                    onError={(e) => {
                      e.currentTarget.src = '/images/sport-gym.jpg';
                    }}
                    className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                      sport.isActive ? '' : 'opacity-60 grayscale'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0806]/90 via-[#0A0806]/35 to-transparent" />
                  {isMember ? (
                    <span className="font-display absolute top-3 left-3 rounded-[2px] bg-[#0A0806]/80 px-2 py-0.5 text-xs font-extrabold tracking-widest text-[#D6FF68]">
                      {indexLabel}
                    </span>
                  ) : null}
                  <div className="absolute top-3 right-3">
                    {sport.isActive ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#a3e635] px-2.5 py-0.5 text-[11px] font-bold text-[#090b10] shadow-xs">
                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#090b10]" />
                        Đang hoạt động
                      </span>
                    ) : (
                      <StatusBadge label="Ngừng hoạt động" tone="amber" className="backdrop-blur-xs" />
                    )}
                  </div>
                  <h3
                    className={`absolute right-4 bottom-3 left-4 tracking-tight text-white ${
                      isMember
                        ? 'font-display text-2xl font-extrabold uppercase'
                        : 'text-lg font-bold'
                    }`}
                  >
                    {sport.name}
                  </h3>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div className="space-y-2">
                    <p className="line-clamp-3 text-xs leading-relaxed text-[var(--scms-text-secondary)]">
                      {sport.description || 'Chưa có mô tả chi tiết cho bộ môn này.'}
                    </p>
                    {sport.requiresPrivateClass || sport.supportsPrivateClass ? (
                      <div className="flex flex-wrap gap-1.5">
                        {sport.requiresPrivateClass ? (
                          <StatusBadge label="Bắt buộc lớp riêng" tone="orange" dot={false} />
                        ) : (
                          <StatusBadge label="Hỗ trợ lớp riêng 1-1" tone="sky" dot={false} />
                        )}
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--scms-border)] pt-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void openDetailModal(sport)}
                      leftIcon={<Eye className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />}
                    >
                      Bảng giá & HLV
                    </Button>

                    {isManager ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(sport)}
                          disabled={isBusy}
                          title="Chỉnh sửa"
                          aria-label={`Chỉnh sửa ${sport.name}`}
                          className="rounded-[var(--scms-radius-btn)] p-2 text-[var(--scms-text-muted)] transition-colors hover:bg-[var(--scms-surface-alt)] hover:text-[var(--scms-text)] disabled:opacity-40"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleStatus(sport)}
                          disabled={isBusy}
                          title={sport.isActive ? 'Ngừng hoạt động' : 'Kích hoạt lại'}
                          aria-label={sport.isActive ? `Ngừng hoạt động ${sport.name}` : `Kích hoạt lại ${sport.name}`}
                          className={`rounded-[var(--scms-radius-btn)] p-2 transition-colors disabled:opacity-40 ${
                            sport.isActive
                              ? 'text-[var(--scms-warn-text)] hover:bg-[var(--scms-warn-bg)]'
                              : 'text-[var(--scms-success-text)] hover:bg-[var(--scms-success-bg)]'
                          }`}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(sport)}
                          disabled={isBusy}
                          title="Xóa bộ môn"
                          aria-label={`Xóa bộ môn ${sport.name}`}
                          className="rounded-[var(--scms-radius-btn)] p-2 text-[var(--scms-danger-text)] transition-colors hover:bg-[var(--scms-danger-bg)] disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Sport Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSport ? 'Chỉnh sửa bộ môn thể thao' : 'Thêm bộ môn thể thao mới'}
        subtitle="Thiết lập thông tin hiển thị và trạng thái mở bán cho bộ môn."
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? <AlertBanner variant="error" message={formError} /> : null}

          <div>
            <label htmlFor="sport-name" className="scms-label mb-1.5">
              Tên bộ môn <span className="text-[var(--scms-danger)]">*</span>
            </label>
            <input
              id="sport-name"
              type="text"
              required
              maxLength={200}
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="VD: Yoga & Pilates, Boxing, Bơi lội..."
              className="scms-input"
            />
          </div>

          <div>
            <label htmlFor="sport-desc" className="scms-label mb-1.5">
              Mô tả
            </label>
            <textarea
              id="sport-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Mô tả nội dung tập luyện, đối tượng phù hợp..."
              className="scms-textarea"
            />
          </div>

          <div>
            <label htmlFor="sport-image" className="scms-label mb-1.5">
              Link ảnh minh họa (tùy chọn)
            </label>
            <input
              id="sport-image"
              type="url"
              value={form.imageUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
              placeholder="https://..."
              className="scms-input"
            />
            <p className="mt-1.5 text-[11px] text-[var(--scms-text-muted)]">
              Để trống hệ thống sẽ tự chọn ảnh thể thao mặc định phù hợp với tên bộ môn.
            </p>
          </div>

          <div className="space-y-2.5 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-3.5">
            <p className="text-xs font-bold text-[var(--scms-text)]">Phân loại lớp học đặc thù</p>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--scms-text-secondary)]">
              <input
                type="checkbox"
                checked={form.requiresPrivateClass || form.supportsPrivateClass}
                disabled={form.requiresPrivateClass}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, supportsPrivateClass: e.target.checked }))
                }
                className="h-4 w-4 rounded accent-[var(--scms-accent-hover)]"
              />
              Hỗ trợ mở lớp riêng 1-1 / nhóm nhỏ (private class)
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--scms-text-secondary)]">
              <input
                type="checkbox"
                checked={form.requiresPrivateClass}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    requiresPrivateClass: e.target.checked,
                    supportsPrivateClass: e.target.checked ? true : prev.supportsPrivateClass,
                  }))
                }
                className="h-4 w-4 rounded accent-[var(--scms-accent-hover)]"
              />
              Bộ môn đặc thù bắt buộc lớp riêng (không cho mở lớp nhóm đông)
            </label>
          </div>

          {editingSport ? (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--scms-text-secondary)]">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="h-4 w-4 rounded accent-[var(--scms-accent-hover)]"
              />
              Bộ môn đang hoạt động
            </label>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[var(--scms-border)] pt-4">
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={saving}>
              {editingSport ? 'Lưu thay đổi' : 'Tạo bộ môn'}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Sport Detail Modal (Pricing + Qualified Coaches) */}
      <ModalDialog
        open={detailSport !== null}
        onClose={() => setDetailSport(null)}
        title={detailSport?.name ?? ''}
        subtitle={
          detailSport?.description || 'Thông tin gói tập áp dụng và huấn luyện viên phụ trách.'
        }
        maxWidth="2xl"
      >
        {detailSport ? (
          <div className="space-y-6">
            {detailError ? <AlertBanner variant="error" message={detailError} /> : null}

            {detailLoading ? (
              <div className="space-y-4">
                <SkeletonBlock className="h-5 w-48" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <SkeletonCard lines={2} />
                  <SkeletonCard lines={2} />
                </div>
                <SkeletonBlock className="h-5 w-52" />
                <SkeletonBlock className="h-14 w-full" />
              </div>
            ) : (
              <>
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--scms-text)]">
                    <Tag className="h-4 w-4 text-[var(--scms-accent-text)]" />
                    Gói tập áp dụng cho bộ môn này
                  </h3>
                  {!detailSport.isActive ? (
                    <p className="mt-2.5 rounded-[var(--scms-radius-card)] border border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] p-3.5 text-xs text-[var(--scms-warn-text)]">
                      Bộ môn đang ngừng hoạt động nên không hiển thị bảng giá mở bán.
                    </p>
                  ) : !detailPricing || detailPricing.packages.length === 0 ? (
                    <p className="mt-2.5 rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] p-4 text-xs text-[var(--scms-text-muted)]">
                      Chưa có gói tập đang mở bán nào được gắn với bộ môn này.
                    </p>
                  ) : (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {detailPricing.packages.map((pkg) => (
                        <div
                          key={pkg.packageId}
                          className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-[var(--scms-text)]">{pkg.name}</p>
                            <StatusBadge
                              label={formatPackageTypeLabel(pkg.packageType)}
                              tone={getPackageTypeTone(pkg.packageType)}
                              dot={false}
                            />
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
                            {pkg.monthlyPrice !== null && pkg.monthlyPrice > 0 ? (
                              <>
                                <span className="font-bold tabular-nums text-[var(--scms-accent-text)]">
                                  {formatVnd(pkg.monthlyPrice)} / tháng
                                </span>
                                {pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                                  <span className="tabular-nums text-[var(--scms-text-muted)]">
                                    ({formatVnd(pkg.yearlyPrice)} / năm)
                                  </span>
                                ) : null}
                              </>
                            ) : pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                              <span className="font-bold tabular-nums text-[var(--scms-accent-text)]">
                                {formatVnd(pkg.yearlyPrice)} / năm
                              </span>
                            ) : (
                              <span className="font-bold text-[var(--scms-accent-text)]">Liên hệ</span>
                            )}
                          </div>
                          {pkg.tagline ? (
                            <p className="mt-1.5 text-[11px] text-[var(--scms-text-muted)]">{pkg.tagline}</p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--scms-text)]">
                    <Users className="h-4 w-4 text-[var(--scms-accent-text)]" />
                    Huấn luyện viên đủ chuyên môn ({detailCoaches.length})
                  </h3>
                  {detailCoaches.length === 0 ? (
                    <p className="mt-2.5 rounded-[var(--scms-radius-card)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] p-4 text-xs text-[var(--scms-text-muted)]">
                      Chưa có huấn luyện viên nào được phân công phụ trách bộ môn này.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {detailCoaches.map((coach) => (
                        <div
                          key={coach.coachId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-4 py-3"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-[var(--scms-text)]">{coach.fullName}</p>
                              {coach.facilityName ? (
                                <StatusBadge label={coach.facilityName} tone="sky" dot={false} />
                              ) : null}
                            </div>
                            {coach.email || coach.specialty ? (
                              <p className="text-xs text-[var(--scms-text-muted)]">
                                {[coach.email, coach.specialty].filter(Boolean).join(' · ')}
                              </p>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-[var(--scms-text-secondary)]">
                            {coach.experienceYears !== null ? (
                              <span className="tabular-nums">{coach.experienceYears} năm KN</span>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
