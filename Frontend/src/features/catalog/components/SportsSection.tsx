import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Dumbbell,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Star,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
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
  getPackageTypeBadgeClass,
  resolveSportImage,
} from './catalogFormatters';

interface SportsSectionProps {
  isManager: boolean;
  onDataChanged: () => void;
}

interface SportFormState {
  name: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
}

const EMPTY_FORM: SportFormState = {
  name: '',
  description: '',
  imageUrl: '',
  isActive: true,
};

export function SportsSection({ isManager, onDataChanged }: SportsSectionProps) {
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

  // Detail drawer/modal state (pricing + coaches)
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên hoặc mô tả bộ môn..."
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
              Hiện bộ môn ngừng hoạt động
            </label>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSports()}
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
              Thêm bộ môn
            </button>
          ) : null}
        </div>
      </div>

      {feedback ? <AlertBanner variant={feedback.variant} message={feedback.message} /> : null}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Đang tải danh sách bộ môn...
        </div>
      ) : filteredSports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Dumbbell className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">Không tìm thấy bộ môn phù hợp</p>
          <p className="mt-1 text-xs text-slate-500">
            Thử đổi từ khóa tìm kiếm hoặc thêm mới bộ môn thể thao cho trung tâm.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSports.map((sport, index) => {
            const isBusy = busyId === sport.id;
            return (
              <article
                key={sport.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-all hover:shadow-md ${
                  sport.isActive ? 'border-slate-200' : 'border-amber-200 bg-amber-50/20'
                }`}
              >
                <div className="relative h-44 overflow-hidden bg-slate-900">
                  <img
                    src={resolveSportImage(sport.name, sport.imageUrl, index)}
                    alt={sport.name}
                    onError={(e) => {
                      e.currentTarget.src = '/images/sport-gym.jpg';
                    }}
                    className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                      sport.isActive ? '' : 'grayscale'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                  <span
                    className={`absolute top-3 right-3 rounded-full px-2.5 py-1 text-[11px] font-bold backdrop-blur-sm ${
                      sport.isActive
                        ? 'bg-emerald-500/90 text-slate-950'
                        : 'bg-amber-400/95 text-slate-950'
                    }`}
                  >
                    {sport.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}
                  </span>
                  <h3 className="absolute right-4 bottom-3 left-4 text-lg font-bold text-white">
                    {sport.name}
                  </h3>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <p className="line-clamp-3 text-xs leading-relaxed text-slate-600">
                    {sport.description || 'Chưa có mô tả chi tiết cho bộ môn này.'}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => void openDetailModal(sport)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Bảng giá & HLV
                    </button>

                    {isManager ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(sport)}
                          disabled={isBusy}
                          title="Chỉnh sửa"
                          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleStatus(sport)}
                          disabled={isBusy}
                          title={sport.isActive ? 'Ngừng hoạt động' : 'Kích hoạt lại'}
                          className={`rounded-lg p-1.5 transition-colors disabled:opacity-40 ${
                            sport.isActive
                              ? 'text-amber-600 hover:bg-amber-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(sport)}
                          disabled={isBusy}
                          title="Xóa bộ môn"
                          className="rounded-lg p-1.5 text-rose-500 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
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
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingSport ? 'Chỉnh sửa bộ môn thể thao' : 'Thêm bộ môn thể thao mới'}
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
                  Tên bộ môn <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="VD: Yoga & Pilates, Boxing, Bơi lội..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Mô tả</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Mô tả nội dung tập luyện, đối tượng phù hợp..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Link ảnh minh họa (tùy chọn)
                </label>
                <input
                  type="url"
                  value={form.imageUrl}
                  onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Để trống hệ thống sẽ tự chọn ảnh thể thao mặc định phù hợp với tên bộ môn.
                </p>
              </div>

              {editingSport ? (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Bộ môn đang hoạt động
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
                  {editingSport ? 'Lưu thay đổi' : 'Tạo bộ môn'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Sport Detail Modal (Pricing + Qualified Coaches) */}
      {detailSport ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{detailSport.name}</h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  {detailSport.description || 'Thông tin gói tập áp dụng và huấn luyện viên phụ trách.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailSport(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-6">
              {detailError ? <AlertBanner variant="error" message={detailError} /> : null}

              {detailLoading ? (
                <div className="flex items-center justify-center py-10 text-sm text-slate-500">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
                  Đang tải dữ liệu từ hệ thống...
                </div>
              ) : (
                <>
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Tag className="h-4 w-4 text-emerald-600" />
                      Gói tập áp dụng cho bộ môn này
                    </h3>
                    {!detailSport.isActive ? (
                      <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                        Bộ môn đang ngừng hoạt động nên không hiển thị bảng giá mở bán.
                      </p>
                    ) : !detailPricing || detailPricing.packages.length === 0 ? (
                      <p className="mt-2 rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                        Chưa có gói tập đang mở bán nào được gắn với bộ môn này.
                      </p>
                    ) : (
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {detailPricing.packages.map((pkg) => (
                          <div
                            key={pkg.packageId}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-bold text-slate-900">{pkg.name}</p>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getPackageTypeBadgeClass(pkg.packageType)}`}
                              >
                                {formatPackageTypeLabel(pkg.packageType)}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
                              {pkg.monthlyPrice !== null && pkg.monthlyPrice > 0 ? (
                                <>
                                  <span className="font-bold text-emerald-700">
                                    {formatVnd(pkg.monthlyPrice)} / tháng
                                  </span>
                                  {pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                                    <span className="text-slate-500">
                                      ({formatVnd(pkg.yearlyPrice)} / năm)
                                    </span>
                                  ) : null}
                                </>
                              ) : pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                                <span className="font-bold text-emerald-700">
                                  {formatVnd(pkg.yearlyPrice)} / năm
                                </span>
                              ) : (
                                <span className="font-bold text-emerald-700">Liên hệ</span>
                              )}
                            </div>
                            {pkg.tagline ? (
                              <p className="mt-1.5 text-[11px] text-slate-600">{pkg.tagline}</p>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Users className="h-4 w-4 text-emerald-600" />
                      Huấn luyện viên đủ chuyên môn ({detailCoaches.length})
                    </h3>
                    {detailCoaches.length === 0 ? (
                      <p className="mt-2 rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                        Chưa có huấn luyện viên nào được phân công phụ trách bộ môn này.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {detailCoaches.map((coach) => (
                          <div
                            key={coach.coachId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                          >
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{coach.fullName}</p>
                              {coach.email || coach.specialty ? (
                                <p className="text-xs text-slate-500">
                                  {[coach.email, coach.specialty].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-slate-600">
                              {coach.experienceYears !== null ? (
                                <span>{coach.experienceYears} năm KN</span>
                              ) : null}
                              {coach.rating !== null ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                                  {coach.rating.toFixed(1)}
                                </span>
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
          </div>
        </div>
      ) : null}
    </div>
  );
}
