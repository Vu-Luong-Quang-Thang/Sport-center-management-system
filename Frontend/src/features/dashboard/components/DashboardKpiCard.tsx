import type { ComponentType } from 'react';
import { StatusBadge, type BadgeTone } from '@/components/ui/StatusBadge';

export type KpiTone = Extract<BadgeTone, 'emerald' | 'amber' | 'sky' | 'slate'>;

interface DashboardKpiCardProps {
  label: string;
  value: string;
  hint: string;
  badge?: string;
  tone?: KpiTone;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const ICON_TONE_CLASSES: Record<KpiTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70',
  amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70',
  sky: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/70',
  slate: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/80',
};

export function DashboardKpiCard({
  label,
  value,
  hint,
  badge,
  tone = 'emerald',
  icon: Icon,
}: DashboardKpiCardProps) {
  return (
    <article className="surface-card flex min-w-0 flex-col justify-between rounded-2xl p-5 transition-colors hover:border-emerald-300/90">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm font-medium text-slate-600">{label}</p>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ICON_TONE_CLASSES[tone]}`}
        >
          <Icon className="h-4 w-4" aria-hidden={true} />
        </span>
      </div>

      <div className="mt-4 space-y-2">
        <p className="font-display text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
          {value}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {badge ? <StatusBadge tone={tone}>{badge}</StatusBadge> : null}
          <span className="truncate text-xs text-slate-500">{hint}</span>
        </div>
      </div>
    </article>
  );
}
