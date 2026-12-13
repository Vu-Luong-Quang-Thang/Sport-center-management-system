import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, RefreshCw, Tag } from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  SectionCard,
  SkeletonBlock,
  SkeletonCard,
  StatusBadge,
} from '@/components/ui';
import { catalogApi } from '../api/catalogApi';
import type { SportItem, SportPricingResponse } from '../types/catalog';
import {
  formatPackageTypeLabel,
  formatVnd,
  getErrorMessage,
  getPackageTypeTone,
} from './catalogFormatters';

interface SportPricingSectionProps {
  isManager: boolean;
  isMember?: boolean;
}

export function SportPricingSection({ isManager, isMember = false }: SportPricingSectionProps) {
  const [sports, setSports] = useState<SportItem[]>([]);
  const [selectedSportId, setSelectedSportId] = useState<string>('');
  const [pricing, setPricing] = useState<SportPricingResponse | null>(null);
  const [loadingSports, setLoadingSports] = useState(true);
  const [loadingPricing, setLoadingPricing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSports = useCallback(async () => {
    setLoadingSports(true);
    setError(null);
    try {
      const data = await catalogApi.getSports(false);
      setSports(data);
      setSelectedSportId((prev) => (prev && data.some((s) => s.id === prev) ? prev : data[0]?.id ?? ''));
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải danh sách bộ môn để tra cứu bảng giá.'));
    } finally {
      setLoadingSports(false);
    }
  }, []);

  useEffect(() => {
    void loadSports();
  }, [loadSports]);

  const loadPricing = useCallback(async (sportId: string) => {
    setLoadingPricing(true);
    setError(null);
    try {
      const data = await catalogApi.getSportPricing(sportId);
      setPricing(data);
    } catch (err) {
      setPricing(null);
      setError(getErrorMessage(err, 'Không thể tải bảng giá theo bộ môn.'));
    } finally {
      setLoadingPricing(false);
    }
  }, []);

  useEffect(() => {
    if (selectedSportId) {
      void loadPricing(selectedSportId);
    } else {
      setPricing(null);
    }
  }, [loadPricing, selectedSportId]);

  return (
    <div className="space-y-5">
      <SectionCard
        title="Bảng giá gói tập theo bộ môn"
        subtitle={
          isManager
            ? 'Dữ liệu đồng bộ trực tiếp từ danh mục gói tập hiện hành. Để thêm hoặc điều chỉnh mức giá gói, vào mục Hồ sơ & Gói tập.'
            : 'Dữ liệu đồng bộ trực tiếp từ danh mục gói tập hiện hành.'
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => (selectedSportId ? void loadPricing(selectedSportId) : void loadSports())}
              disabled={loadingSports || loadingPricing}
              leftIcon={
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingSports || loadingPricing ? 'animate-spin' : ''}`}
                />
              }
            >
              Làm mới
            </Button>
            <Link
              to="/memberships"
              className="inline-flex h-8 items-center gap-1.5 rounded-[var(--scms-radius-btn)] bg-[var(--scms-accent)] px-3.5 text-xs font-bold text-[var(--scms-accent-ink)] shadow-xs transition-colors hover:bg-[var(--scms-accent-hover)]"
            >
              {isManager ? 'Quản lý gói tập' : 'Đăng ký gói tập'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </>
        }
      >
        {/* Sport filter pills */}
        {loadingSports ? (
          <div className="flex flex-wrap gap-2">
            <SkeletonBlock className="h-9 w-24" />
            <SkeletonBlock className="h-9 w-28" />
            <SkeletonBlock className="h-9 w-24" />
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {sports.map((sport) => {
              const active = sport.id === selectedSportId;
              return (
                <button
                  key={sport.id}
                  type="button"
                  onClick={() => setSelectedSportId(sport.id)}
                  className={`rounded-[var(--scms-radius-btn)] px-3.5 py-2 text-xs transition-all ${
                    active
                      ? 'bg-[var(--scms-accent)] font-bold text-[var(--scms-accent-ink)] shadow-xs'
                      : 'border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] font-medium text-[var(--scms-text-secondary)] hover:border-[var(--scms-border-strong)] hover:text-[var(--scms-text)]'
                  }`}
                >
                  {sport.name}
                </button>
              );
            })}
          </div>
        )}
      </SectionCard>

      {error ? <AlertBanner variant="error" message={error} /> : null}

      {loadingPricing ? (
        <div className="grid gap-5 md:grid-cols-3">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : !pricing || pricing.packages.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="Chưa có gói tập đang mở bán cho bộ môn này"
          description="Quản lý trung tâm có thể liên kết gói tập với bộ môn trong mục Hồ sơ & Gói tập."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-3">
          {pricing.packages.map((pkg, idx) => {
            const highlighted = pkg.packageType.toLowerCase() === 'multi_sport' || idx === 1;

            if (highlighted) {
              return (
                <div
                  key={pkg.packageId}
                  className="flex flex-col justify-between rounded-[var(--scms-radius-card)] border-2 border-[var(--scms-accent)]/60 bg-[#0A0806] p-6 text-white shadow-[var(--scms-shadow-card)] transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className={
                          isMember
                            ? 'font-display text-2xl font-extrabold tracking-tight text-white uppercase'
                            : 'text-base font-bold text-white'
                        }
                      >
                        {pkg.name}
                      </h3>
                      <span className="inline-flex shrink-0 items-center rounded-full bg-[#D6FF68] px-2.5 py-0.5 text-[11px] font-bold text-[#0A0806]">
                        {formatPackageTypeLabel(pkg.packageType)}
                      </span>
                    </div>

                    {pkg.tagline ? (
                      <p className="mt-1.5 text-xs font-medium text-[#D6FF68]">{pkg.tagline}</p>
                    ) : null}

                    <div className="mt-5 space-y-1.5 border-y border-neutral-800 py-4">
                      {pkg.monthlyPrice !== null && pkg.monthlyPrice > 0 ? (
                        <>
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums text-white">
                              {formatVnd(pkg.monthlyPrice)}
                            </span>
                            <span className="text-xs text-neutral-400">/ tháng</span>
                          </div>
                          {pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                            <p className="text-xs text-neutral-400">
                              Gói năm:{' '}
                              <strong className="font-bold tabular-nums text-[#D6FF68]">
                                {formatVnd(pkg.yearlyPrice)}
                              </strong>{' '}
                              / năm
                            </p>
                          ) : null}
                        </>
                      ) : pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums text-white">
                            {formatVnd(pkg.yearlyPrice)}
                          </span>
                          <span className="text-xs text-neutral-400">/ năm</span>
                        </div>
                      ) : (
                        <span className="font-display text-3xl font-extrabold text-white">Liên hệ</span>
                      )}
                    </div>

                    <p className="mt-4 text-xs leading-relaxed text-neutral-300">
                      {pkg.description || `Áp dụng trực tiếp cho bộ môn ${pricing.sportName}.`}
                    </p>
                  </div>

                  <Link
                    to="/memberships"
                    className="mt-6 flex items-center justify-center gap-2 rounded-[var(--scms-radius-btn)] bg-[#D6FF68] px-4 py-2.5 text-xs font-extrabold text-[#0A0806] transition-colors hover:bg-[#C4F248]"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {isManager ? 'Xem chi tiết gói' : 'Chọn gói này'}
                  </Link>
                </div>
              );
            }

            return (
              <div
                key={pkg.packageId}
                className="scms-card-interactive flex flex-col justify-between p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className={
                        isMember
                          ? 'font-display text-2xl font-extrabold tracking-tight text-[var(--scms-text)] uppercase'
                          : 'text-base font-bold text-[var(--scms-text)]'
                      }
                    >
                      {pkg.name}
                    </h3>
                    <StatusBadge
                      label={formatPackageTypeLabel(pkg.packageType)}
                      tone={getPackageTypeTone(pkg.packageType)}
                      dot={false}
                    />
                  </div>

                  {pkg.tagline ? (
                    <p className="mt-1.5 text-xs font-semibold text-[var(--scms-accent-text)]">
                      {pkg.tagline}
                    </p>
                  ) : null}

                  <div className="mt-5 space-y-1.5 border-y border-[var(--scms-border)] py-4">
                    {pkg.monthlyPrice !== null && pkg.monthlyPrice > 0 ? (
                      <>
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums text-[var(--scms-text)]">
                            {formatVnd(pkg.monthlyPrice)}
                          </span>
                          <span className="text-xs text-[var(--scms-text-muted)]">/ tháng</span>
                        </div>
                        {pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                          <p className="text-xs text-[var(--scms-text-muted)]">
                            Gói năm:{' '}
                            <strong className="font-bold tabular-nums text-[var(--scms-accent-text)]">
                              {formatVnd(pkg.yearlyPrice)}
                            </strong>{' '}
                            / năm
                          </p>
                        ) : null}
                      </>
                    ) : pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums text-[var(--scms-text)]">
                          {formatVnd(pkg.yearlyPrice)}
                        </span>
                        <span className="text-xs text-[var(--scms-text-muted)]">/ năm</span>
                      </div>
                    ) : (
                      <span className="font-display text-3xl font-extrabold text-[var(--scms-text)]">
                        Liên hệ
                      </span>
                    )}
                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-[var(--scms-text-secondary)]">
                    {pkg.description || `Áp dụng trực tiếp cho bộ môn ${pricing.sportName}.`}
                  </p>
                </div>

                <Link
                  to="/memberships"
                  className="mt-6 flex items-center justify-center gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-4 py-2.5 text-xs font-bold text-[var(--scms-text)] transition-colors hover:border-[var(--scms-accent-border)] hover:bg-[var(--scms-accent-bg)] hover:text-[var(--scms-accent-text)]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isManager ? 'Xem chi tiết gói' : 'Chọn gói này'}
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
