import type { ReactNode } from 'react';

export type StatusTone = 'emerald' | 'amber' | 'rose' | 'sky' | 'slate';

interface StatusBadgeProps {
  tone?: StatusTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<StatusTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200/80',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200/80',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200/80',
};

const DOT_CLASSES: Record<StatusTone, string> = {
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  sky: 'bg-sky-500',
  slate: 'bg-slate-400',
};

export function StatusBadge({
  tone = 'slate',
  dot = false,
  children,
  className = '',
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_CLASSES[tone]}`}
        />
      ) : null}
      {children}
    </span>
  );
}
