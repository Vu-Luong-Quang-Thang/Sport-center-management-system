import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Loader2, RefreshCw, Tag } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { catalogApi } from '../api/catalogApi';
import type { SportItem, SportPricingResponse } from '../types/catalog';
import {
  formatPackageTypeLabel,
  formatVnd,
  getErrorMessage,
  getPackageTypeBadgeClass,
} from './catalogFormatters';

interface SportPricingSectionProps {
  isManager: boolean;
}

export function SportPricingSection({ isManager }: SportPricingSectionProps) {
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
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Bảng giá gói tập theo bộ môn</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Dữ liệu đồng bộ trực tiếp từ danh mục gói tập hiện hành.
              {isManager ? ' Để thêm hoặc điều chỉnh mức giá gói, vào mục Hồ sơ & Gói tập.' : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (selectedSportId ? void loadPricing(selectedSportId) : void loadSports())}
              disabled={loadingSports || loadingPricing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingSports || loadingPricing ? 'animate-spin' : ''}`}
              />
              Làm mới
            </button>
            <Link
              to="/memberships"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-600"
            >
              {isManager ? 'Quản lý gói tập' : 'Đăng ký gói tập'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Sport filter pills */}
        {loadingSports ? (
          <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
            Đang tải bộ môn...
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            {sports.map((sport) => {
              const active = sport.id === selectedSportId;
              return (
                <button
                  key={sport.id}
                  type="button"
                  onClick={() => setSelectedSportId(sport.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50'
                  }`}
                >
                  {sport.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error ? <AlertBanner variant="error" message={error} /> : null}

      {loadingPricing ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Đang tải bảng giá...
        </div>
      ) : !pricing || pricing.packages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Tag className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            Chưa có gói tập đang mở bán cho bộ môn này
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Quản lý trung tâm có thể liên kết gói tập với bộ môn trong mục Hồ sơ & Gói tập.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-3">
          {pricing.packages.map((pkg, idx) => {
            const highlighted = pkg.packageType.toLowerCase() === 'multi_sport' || idx === 1;
            return (
              <div
                key={pkg.packageId}
                className={`flex flex-col justify-between rounded-2xl border p-6 transition-all ${
                  highlighted
                    ? 'border-emerald-500 bg-slate-900 text-white shadow-lg shadow-slate-900/10'
                    : 'border-slate-200 bg-white text-slate-900 shadow-xs hover:border-emerald-300'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold">{pkg.name}</h3>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                        highlighted
                          ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-300'
                          : getPackageTypeBadgeClass(pkg.packageType)
                      }`}
                    >
                      {formatPackageTypeLabel(pkg.packageType)}
                    </span>
                  </div>

                  {pkg.tagline ? (
                    <p
                      className={`mt-1 text-xs ${
                        highlighted ? 'text-emerald-300' : 'text-emerald-700'
                      }`}
                    >
                      {pkg.tagline}
                    </p>
                  ) : null}

                  <div className="mt-5 space-y-1">
                    {pkg.monthlyPrice !== null && pkg.monthlyPrice > 0 ? (
                      <>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-extrabold">{formatVnd(pkg.monthlyPrice)}</span>
                          <span className={`text-xs ${highlighted ? 'text-slate-400' : 'text-slate-500'}`}>
                            / tháng
                          </span>
                        </div>
                        {pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                          <p className={`text-xs ${highlighted ? 'text-slate-300' : 'text-slate-500'}`}>
                            Gói năm:{' '}
                            <strong className={highlighted ? 'text-white' : 'text-slate-800'}>
                              {formatVnd(pkg.yearlyPrice)}
                            </strong>{' '}
                            / năm
                          </p>
                        ) : null}
                      </>
                    ) : pkg.yearlyPrice !== null && pkg.yearlyPrice > 0 ? (
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-extrabold">{formatVnd(pkg.yearlyPrice)}</span>
                        <span className={`text-xs ${highlighted ? 'text-slate-400' : 'text-slate-500'}`}>
                          / năm
                        </span>
                      </div>
                    ) : (
                      <span className="text-2xl font-extrabold">Liên hệ</span>
                    )}
                  </div>

                  <p
                    className={`mt-4 text-xs leading-relaxed ${
                      highlighted ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {pkg.description || `Áp dụng trực tiếp cho bộ môn ${pricing.sportName}.`}
                  </p>
                </div>

                <Link
                  to="/memberships"
                  className={`mt-6 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
                    highlighted
                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                      : 'bg-slate-900 text-white hover:bg-emerald-600'
                  }`}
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
