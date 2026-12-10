import type { ReactNode } from 'react';

export type BadgeTone = 'emerald' | 'amber' | 'rose' | 'sky' | 'slate';

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80',
  amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80',
  rose: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80',
  sky: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/80',
  slate: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/80',
};

export interface StatusBadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function StatusBadge({
  tone = 'slate',
  children,
  className = '',
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
