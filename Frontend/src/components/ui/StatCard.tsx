import type { ComponentType } from 'react';

export type StatAccent =
  | 'emerald'
  | 'lime'
  | 'orange'
  | 'teal'
  | 'sky'
  | 'amber'
  | 'rose'
  | 'slate';

export interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  delta?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  icon?: ComponentType<{ className?: string }>;
  accent?: StatAccent;
  className?: string;
}

const ACCENT_STYLES: Record<StatAccent, { icon: string; bar: string }> = {
  lime: {
    icon: 'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-accent-text)]',
    bar: 'bg-[var(--scms-accent-hover)]',
  },
  emerald: {
    icon: 'border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] text-[var(--scms-success-text)]',
    bar: 'bg-[var(--scms-success)]',
  },
  orange: {
    icon: 'border-[var(--scms-orange-border)] bg-[var(--scms-orange-bg)] text-[var(--scms-orange-text)]',
    bar: 'bg-[var(--scms-orange)]',
  },
  teal: {
    icon: 'border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] text-[var(--scms-info-text)]',
    bar: 'bg-[var(--scms-info)]',
  },
  sky: {
    icon: 'border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] text-[var(--scms-info-text)]',
    bar: 'bg-[var(--scms-info)]',
  },
  amber: {
    icon: 'border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] text-[var(--scms-warn-text)]',
    bar: 'bg-[var(--scms-warn)]',
  },
  rose: {
    icon: 'border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] text-[var(--scms-danger-text)]',
    bar: 'bg-[var(--scms-danger)]',
  },
  slate: {
    icon: 'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)]',
    bar: 'bg-[var(--scms-text-muted)]',
  },
};

const DELTA_STYLES = {
  positive:
    'border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] text-[var(--scms-success-text)]',
  negative:
    'border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] text-[var(--scms-danger-text)]',
  neutral:
    'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)]',
} as const;

export function StatCard({
  label,
  value,
  hint,
  delta,
  deltaTone = 'neutral',
  icon: Icon,
  accent = 'lime',
  className = '',
}: StatCardProps) {
  const styles = ACCENT_STYLES[accent];

  return (
    <div
      className={`relative overflow-hidden rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-5 shadow-[var(--scms-shadow-card)] transition-colors hover:border-[var(--scms-border-strong)] ${className}`.trim()}
    >
      <div aria-hidden="true" className={`absolute inset-x-0 top-0 h-[3px] ${styles.bar}`} />
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 space-y-1.5">
          <p className="text-xs font-semibold tracking-wide text-[var(--scms-text-muted)] uppercase">
            {label}
          </p>
          <p className="text-xl leading-tight font-extrabold tracking-tight text-[var(--scms-text)] tabular-nums sm:text-2xl xl:text-[22px] 2xl:text-2xl">
            {value}
          </p>
        </div>
        {Icon ? (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--scms-radius-btn)] border ${styles.icon}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        ) : null}
      </div>

      {delta || hint ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {delta ? (
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${DELTA_STYLES[deltaTone]}`}
            >
              {delta}
            </span>
          ) : null}
          {hint ? <p className="truncate text-xs text-[var(--scms-text-muted)]">{hint}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
