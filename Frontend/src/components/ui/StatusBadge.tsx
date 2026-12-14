export type StatusTone =
  | 'emerald'
  | 'lime'
  | 'orange'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'slate'
  | 'violet';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  dot?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

const TONE_STYLES: Record<StatusTone, { pill: string; dot: string }> = {
  emerald: {
    pill: 'border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] text-[var(--scms-success-text)]',
    dot: 'bg-[var(--scms-success)]',
  },
  lime: {
    pill: 'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-accent-text)]',
    dot: 'bg-[var(--scms-accent-hover)]',
  },
  orange: {
    pill: 'border-[var(--scms-orange-border)] bg-[var(--scms-orange-bg)] text-[var(--scms-orange-text)]',
    dot: 'bg-[var(--scms-orange)]',
  },
  amber: {
    pill: 'border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] text-[var(--scms-warn-text)]',
    dot: 'bg-[var(--scms-warn)]',
  },
  rose: {
    pill: 'border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] text-[var(--scms-danger-text)]',
    dot: 'bg-[var(--scms-danger)]',
  },
  sky: {
    pill: 'border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] text-[var(--scms-info-text)]',
    dot: 'bg-[var(--scms-info)]',
  },
  slate: {
    pill: 'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)]',
    dot: 'bg-[var(--scms-text-muted)]',
  },
  violet: {
    pill: 'border-[var(--scms-violet-border)] bg-[var(--scms-violet-bg)] text-[var(--scms-violet-text)]',
    dot: 'bg-[var(--scms-violet)]',
  },
};

const SIZE_STYLES = {
  sm: 'px-2.5 py-0.5 text-[11px]',
  md: 'px-3 py-1 text-xs',
} as const;

export function StatusBadge({
  label,
  tone = 'slate',
  dot = true,
  size = 'sm',
  className = '',
}: StatusBadgeProps) {
  const styles = TONE_STYLES[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${SIZE_STYLES[size]} ${styles.pill} ${className}`.trim()}
    >
      {dot ? <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} /> : null}
      {label}
    </span>
  );
}
