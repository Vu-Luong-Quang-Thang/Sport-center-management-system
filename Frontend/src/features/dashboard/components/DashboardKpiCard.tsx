import type { ComponentType } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

export type KpiTone = 'emerald' | 'slate' | 'amber' | 'sky';

export interface DashboardKpiCardProps {
  label: string;
  value: string;
  subtitle?: string;
  icon: ComponentType<{ className?: string }>;
  tone?: KpiTone;
  to?: string;
}

const ICON_TONE_CLASSES: Record<KpiTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200/80',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200/80',
};

const VALUE_TONE_CLASSES: Record<KpiTone, string> = {
  emerald: 'text-slate-900',
  slate: 'text-slate-900',
  amber: 'text-amber-700',
  sky: 'text-slate-900',
};

export function DashboardKpiCard({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = 'emerald',
  to,
}: DashboardKpiCardProps) {
  const cardBody = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <p
            className={`mt-2 truncate font-display text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl ${VALUE_TONE_CLASSES[tone]}`}
            title={value}
          >
            {value}
          </p>
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${ICON_TONE_CLASSES[tone]}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <p className="truncate text-xs text-slate-500">{subtitle ?? 'Cập nhật theo dữ liệu hiện tại'}</p>
        {to ? (
          <ArrowUpRight
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-emerald-600"
          />
        ) : null}
      </div>
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="group block rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs transition-shadow hover:border-emerald-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
      >
        {cardBody}
      </Link>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-xs">{cardBody}</div>
  );
}
