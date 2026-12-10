import type { CSSProperties } from 'react';

export function Skeleton({
  className = '',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      style={style}
      className={`animate-pulse rounded-md bg-slate-200/80 ${className}`}
    />
  );
}

const KPI_GRID_CLASSES: Record<2 | 3 | 4, string> = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4',
};

export function KpiCardsSkeleton({ count = 4 }: { count?: 2 | 3 | 4 }) {
  return (
    <div aria-hidden="true" className={`grid w-full gap-4 ${KPI_GRID_CLASSES[count]}`}>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="surface-card flex flex-col justify-between rounded-2xl p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-9 w-9 rounded-xl" />
          </div>
          <div className="mt-4 space-y-2.5">
            <Skeleton className="h-8 w-24 rounded-lg" />
            <Skeleton className="h-4 w-36 bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({
  rows = 5,
  cols = 5,
  className = '',
}: {
  rows?: number;
  cols?: number;
  className?: string;
}) {
  const middleCols = Math.max(0, cols - 3);
  return (
    <div
      aria-hidden="true"
      className={`surface-card w-full overflow-hidden rounded-2xl divide-y divide-slate-100 ${className}`}
    >
      <div className="flex items-center gap-4 bg-slate-50/90 px-5 py-3.5">
        {Array.from({ length: cols }).map((_, idx) => (
          <Skeleton
            key={idx}
            className={`h-3.5 ${idx === 0 ? 'w-36' : idx === 1 ? 'w-24' : 'flex-1'}`}
          />
        ))}
      </div>

      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div key={rowIdx} className="flex items-center gap-4 px-5 py-4">
          <div className="flex w-36 shrink-0 items-center gap-3">
            <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-2.5 w-14 bg-slate-100" />
            </div>
          </div>
          <Skeleton className="h-3.5 w-24 shrink-0" />
          {Array.from({ length: middleCols }).map((_, colIdx) => (
            <Skeleton key={colIdx} className="h-3.5 flex-1 bg-slate-100" />
          ))}
          <Skeleton className="ml-auto h-7 w-20 shrink-0 rounded-lg" />
        </div>
      ))}
    </div>
  );
}

export function PricingCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      aria-hidden="true"
      className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 md:grid-cols-3"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="surface-card flex flex-col justify-between rounded-2xl p-6"
        >
          <div className="space-y-4">
            <Skeleton className="h-6 w-32 rounded-lg" />
            <Skeleton className="h-4 w-44 bg-slate-100" />
            <Skeleton className="my-3 h-9 w-36 rounded-lg" />
            <div className="space-y-2.5 border-t border-slate-100 pt-4">
              {Array.from({ length: 4 }).map((_, lineIdx) => (
                <Skeleton
                  key={lineIdx}
                  className={`h-3.5 bg-slate-100 ${lineIdx % 2 === 0 ? 'w-full' : 'w-4/5'}`}
                />
              ))}
            </div>
          </div>
          <Skeleton className="mt-6 h-11 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

const CHART_BAR_HEIGHTS = [42, 68, 35, 86, 58, 76, 48, 92, 66, 80, 44, 62];

export function ChartSkeleton({ height = 220 }: { height?: number }) {
  return (
    <div
      aria-hidden="true"
      className="surface-card flex w-full flex-col gap-4 rounded-2xl p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-24 bg-slate-100" />
      </div>
      <div
        style={{ height }}
        className="flex items-end justify-between gap-2.5 border-b border-slate-100 px-2 pt-4"
      >
        {CHART_BAR_HEIGHTS.map((val, idx) => (
          <div key={idx} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
            <Skeleton
              style={{ height: `${val}%` }}
              className="w-full max-w-7 rounded-t-lg bg-emerald-100/80"
            />
            <Skeleton className="h-2.5 w-5 bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function PageLoader({
  message = 'Đang tải dữ liệu…',
  subMessage = 'Vui lòng đợi trong giây lát.',
  className = '',
}: {
  message?: string;
  subMessage?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex min-h-[280px] w-full flex-col items-center justify-center p-10 text-center ${className}`}
    >
      <div className="relative mb-5 flex items-center justify-center">
        <div
          aria-hidden="true"
          className="h-14 w-14 animate-spin rounded-full border-3 border-emerald-600/20 border-t-emerald-600"
        />
        <div className="absolute inset-2 flex items-center justify-center rounded-full bg-white shadow-xs">
          <span
            className="font-display text-xs font-extrabold tracking-tight text-emerald-700"
            translate="no"
          >
            SG
          </span>
        </div>
      </div>
      <p className="font-display text-sm font-bold text-slate-900">{message}</p>
      {subMessage ? <p className="mt-1 text-xs text-slate-500">{subMessage}</p> : null}
    </div>
  );
}
