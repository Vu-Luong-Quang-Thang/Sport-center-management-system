export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`}
    />
  );
}

const KPI_GRID_CLASSES: Record<2 | 3 | 4, string> = {
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
  4: 'sm:grid-cols-2 xl:grid-cols-4',
};

export function KpiCardsSkeleton({ count = 4 }: { count?: 2 | 3 | 4 }) {
  return (
    <div
      role="status"
      aria-label="Đang tải số liệu tổng quan"
      className={`grid grid-cols-1 gap-4 ${KPI_GRID_CLASSES[count]}`}
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-28" />
            </div>
            <Skeleton className="h-10 w-10 rounded-xl" />
          </div>
          <Skeleton className="mt-4 h-3 w-36" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div
      role="status"
      aria-label="Đang tải danh sách"
      className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs"
    >
      <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
        <div className="flex items-center gap-4">
          {Array.from({ length: columns }).map((_, index) => (
            <Skeleton key={index} className="h-3.5 flex-1" />
          ))}
        </div>
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div key={rowIndex} className="flex items-center gap-4 px-5 py-4">
            {Array.from({ length: columns }).map((__, colIndex) => (
              <Skeleton
                key={colIndex}
                className={`h-4 flex-1 ${colIndex === 0 ? 'max-w-[200px]' : ''}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PricingCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Đang tải danh sách gói tập"
      className="grid grid-cols-1 gap-6 md:grid-cols-3"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs"
        >
          <div className="space-y-4">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-4 w-48" />
            <Skeleton className="mt-2 h-10 w-40" />
            <div className="space-y-2.5 border-t border-slate-100 pt-5">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-5/6" />
              <Skeleton className="h-3.5 w-4/6" />
            </div>
          </div>
          <Skeleton className="mt-7 h-11 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ heightClass = 'h-60' }: { heightClass?: string }) {
  return (
    <div
      role="status"
      aria-label="Đang tải biểu đồ"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-20" />
      </div>
      <Skeleton className={`mt-5 w-full rounded-xl ${heightClass}`} />
    </div>
  );
}

export function PageLoader({ message = 'Đang tải dữ liệu…' }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[320px] flex-col items-center justify-center px-6 py-12"
    >
      <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
        <span className="font-display text-base font-extrabold tracking-tight">SG</span>
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-ping rounded-2xl bg-emerald-500/30"
        />
      </div>
      <p className="mt-4 text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
