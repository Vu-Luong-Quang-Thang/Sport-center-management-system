import type { ReactNode } from 'react';

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  badge?: ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  badge,
  className = '',
}: PageHeaderProps) {
  return (
    <div
      className={`flex flex-col justify-between gap-4 border-b border-[var(--scms-border)] pb-5 sm:flex-row sm:items-end ${className}`.trim()}
    >
      <div className="space-y-1.5">
        {eyebrow ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-3 py-0.5 text-[11px] font-bold tracking-wider text-[var(--scms-accent-text)] uppercase">
            {eyebrow}
          </span>
        ) : null}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--scms-text)] sm:text-3xl">
            {title}
          </h1>
          {badge}
        </div>
        {description ? (
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--scms-text-muted)]">
            {description}
          </p>
        ) : null}
      </div>

      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  );
}
