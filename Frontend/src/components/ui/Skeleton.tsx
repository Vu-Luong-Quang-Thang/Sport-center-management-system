export interface SkeletonBlockProps {
  className?: string;
}

export function SkeletonBlock({ className = 'h-4 w-full' }: SkeletonBlockProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[var(--scms-radius-btn)] bg-[var(--scms-border)]/70 ${className}`.trim()}
    />
  );
}

export interface SkeletonCardProps {
  lines?: number;
  className?: string;
}

export function SkeletonCard({ lines = 3, className = '' }: SkeletonCardProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Đang tải dữ liệu"
      className={`rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-5 shadow-[var(--scms-shadow-card)] ${className}`.trim()}
    >
      <div className="space-y-3">
        <SkeletonBlock className="h-4 w-1/3" />
        {Array.from({ length: lines }).map((_, idx) => (
          <SkeletonBlock
            key={idx}
            className={`h-3.5 ${idx === lines - 1 ? 'w-2/3' : 'w-full'}`}
          />
        ))}
      </div>
    </div>
  );
}
