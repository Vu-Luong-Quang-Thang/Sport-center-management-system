import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button, ModalDialog } from '@/components/ui';
import type { PackageItem, SportItem } from '../api/membershipApi';

export interface PackageFormState {
  id: string;
  name: string;
  tagline: string;
  packageType: string;
  monthlyPrice: string;
  yearlyPrice: string;
  description: string;
  featuresText: string;
  benefitsText: string;
  sportIds: string[];
  catalogJson: string;
  tierRank: number;
  facilityScope: string;
  classDiscountPct: number;
}

export const createEmptyPackageForm = (): PackageFormState => ({
  id: '',
  name: '',
  tagline: '',
  packageType: 'membership',
  monthlyPrice: '',
  yearlyPrice: '',
  description: '',
  featuresText: '',
  benefitsText: '',
  sportIds: [],
  catalogJson: '',
  tierRank: 1,
  facilityScope: 'all_facilities',
  classDiscountPct: 0,
});

interface PackageFormModalProps {
  open: boolean;
  onClose: () => void;
  editingPackage: PackageItem | null;
  packageForm: PackageFormState;
  setPackageForm: Dispatch<SetStateAction<PackageFormState>>;
  sports: SportItem[];
  sportsLoading: boolean;
  sportsError: string | null;
  onRetrySports: () => void;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function PackageFormModal({
  open,
  onClose,
  editingPackage,
  packageForm,
  setPackageForm,
  sports,
  sportsLoading,
  sportsError,
  onRetrySports,
  saving,
  onSubmit,
}: PackageFormModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingPackage ? `Chỉnh sửa gói ${editingPackage.name}` : 'Tạo gói hội viên mới'}
      subtitle="Thiết lập thông tin, mức giá, bộ môn áp dụng và quyền lợi hiển thị cho hội viên."
      maxWidth="2xl"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="pkg-id" className="scms-label">
              Mã package (duy nhất) <span className="text-[var(--scms-danger)]">*</span>
            </label>
            <input
              id="pkg-id"
              required
              disabled={!!editingPackage}
              value={packageForm.id}
              onChange={(e) => setPackageForm((prev) => ({ ...prev, id: e.target.value }))}
              placeholder="vd: all-access-pro"
              className="scms-input font-mono disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pkg-name" className="scms-label">
              Tên gói <span className="text-[var(--scms-danger)]">*</span>
            </label>
            <input
              id="pkg-name"
              required
              value={packageForm.name}
              onChange={(e) => setPackageForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Gói Toàn Diện Pro"
              className="scms-input"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pkg-type" className="scms-label">
              Loại gói
            </label>
            <select
              id="pkg-type"
              value={packageForm.packageType}
              onChange={(e) => setPackageForm((prev) => ({ ...prev, packageType: e.target.value }))}
              className="scms-select"
            >
              <option value="single_sport">Một bộ môn</option>
              <option value="multi_sport">Nhiều bộ môn</option>
              <option value="all_access">Toàn quyền truy cập</option>
              <option value="membership">Hội viên</option>
              <option value="sport">Thể thao</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pkg-monthly" className="scms-label">
              Giá tháng (VNĐ)
            </label>
            <input
              id="pkg-monthly"
              type="number"
              min="0"
              value={packageForm.monthlyPrice}
              onChange={(e) =>
                setPackageForm((prev) => ({ ...prev, monthlyPrice: e.target.value }))
              }
              placeholder="890000"
              className="scms-input tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pkg-yearly" className="scms-label">
              Giá năm (VNĐ)
            </label>
            <input
              id="pkg-yearly"
              type="number"
              min="0"
              value={packageForm.yearlyPrice}
              onChange={(e) => setPackageForm((prev) => ({ ...prev, yearlyPrice: e.target.value }))}
              placeholder="8900000"
              className="scms-input tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pkg-tagline" className="scms-label">
              Tagline
            </label>
            <input
              id="pkg-tagline"
              value={packageForm.tagline}
              onChange={(e) => setPackageForm((prev) => ({ ...prev, tagline: e.target.value }))}
              placeholder="Phổ biến nhất cho người tập chuyên sâu"
              className="scms-input"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pkg-tier" className="scms-label">Cấp gói (dùng để xét nâng cấp)</label>
            <input id="pkg-tier" type="number" min="1" step="1" value={packageForm.tierRank}
              onChange={(event) => setPackageForm((prev) => ({ ...prev, tierRank: Number(event.target.value) }))}
              className="scms-input" />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pkg-scope" className="scms-label">Phạm vi cơ sở</label>
            <select id="pkg-scope" value={packageForm.facilityScope}
              onChange={(event) => setPackageForm((prev) => ({ ...prev, facilityScope: event.target.value }))}
              className="scms-select">
              <option value="all_facilities">Tất cả cơ sở</option>
              <option value="single_facility">Một cơ sở</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pkg-class-discount" className="scms-label">Ưu đãi lớp (%)</label>
            <input id="pkg-class-discount" type="number" min="0" max="100" step="0.01" value={packageForm.classDiscountPct}
              onChange={(event) => setPackageForm((prev) => ({ ...prev, classDiscountPct: Number(event.target.value) }))}
              className="scms-input" />
          </div>

          <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
            <label htmlFor="pkg-desc" className="scms-label">
              Mô tả chi tiết
            </label>
            <textarea
              id="pkg-desc"
              rows={3}
              value={packageForm.description}
              onChange={(e) => setPackageForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Mô tả ngắn gọn về phạm vi sử dụng và đối tượng phù hợp..."
              className="scms-textarea"
            />
          </div>
        </div>

        <fieldset className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-4">
          <legend className="px-1.5 text-xs font-bold tracking-wide text-[var(--scms-text-secondary)]">
            Bộ môn áp dụng
          </legend>
          {sportsLoading ? (
            <p className="text-xs text-[var(--scms-text-muted)]">Đang tải danh sách bộ môn...</p>
          ) : sportsError ? (
            <div className="flex items-center justify-between gap-3 text-xs text-[var(--scms-danger-text)]">
              <span>{sportsError}</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={onRetrySports}
              >
                Thử lại
              </Button>
            </div>
          ) : sports.length === 0 ? (
            <p className="text-xs text-[var(--scms-text-muted)]">
              Chưa có bộ môn nào được cấu hình.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {sports.map((sport) => {
                const isSelected = packageForm.sportIds.includes(sport.id);
                return (
                  <label
                    key={sport.id}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-[var(--scms-radius-btn)] border px-3 py-2 text-xs transition-colors ${
                      isSelected
                        ? 'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] font-semibold text-[var(--scms-text)]'
                        : 'border-[var(--scms-border)] bg-[var(--scms-surface)] font-medium text-[var(--scms-text-secondary)] hover:border-[var(--scms-border-strong)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={!sport.isActive && !isSelected}
                      onChange={(event) =>
                        setPackageForm((current) => ({
                          ...current,
                          sportIds: event.target.checked
                            ? [...new Set([...current.sportIds, sport.id])]
                            : current.sportIds.filter((id) => id !== sport.id),
                        }))
                      }
                      className="h-3.5 w-3.5 rounded accent-[var(--scms-accent-hover)]"
                    />
                    <span className="truncate">
                      {sport.name}
                      {sport.isActive ? '' : ' (ngừng hoạt động)'}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="pkg-features" className="scms-label">
              Features (mỗi dòng 1 mục; thêm ! đầu dòng để nổi bật)
            </label>
            <textarea
              id="pkg-features"
              rows={3}
              value={packageForm.featuresText}
              onChange={(e) =>
                setPackageForm((prev) => ({ ...prev, featuresText: e.target.value }))
              }
              placeholder={'!Không giới hạn lớp nhóm\nTủ đồ cá nhân miễn phí'}
              className="scms-textarea"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pkg-benefits" className="scms-label">
              Benefits (mỗi dòng: Loại | Mô tả)
            </label>
            <textarea
              id="pkg-benefits"
              rows={3}
              value={packageForm.benefitsText}
              onChange={(e) =>
                setPackageForm((prev) => ({ ...prev, benefitsText: e.target.value }))
              }
              placeholder={'Tiện ích | Miễn phí khăn tập & xông hơi'}
              className="scms-textarea"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pkg-catalog-json" className="scms-label">
            Catalog JSON (tùy chọn)
          </label>
          <textarea
            id="pkg-catalog-json"
            rows={2}
            value={packageForm.catalogJson}
            onChange={(e) => setPackageForm((prev) => ({ ...prev, catalogJson: e.target.value }))}
            className="scms-textarea font-mono text-xs"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-[var(--scms-border)] pt-4">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            {editingPackage ? 'Lưu thay đổi' : 'Tạo package'}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
