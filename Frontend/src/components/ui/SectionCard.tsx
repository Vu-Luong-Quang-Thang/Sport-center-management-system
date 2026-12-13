import type { ReactNode } from 'react';

export interface SectionCardProps {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  noPadding?: boolean;
}

export function SectionCard({
  title,
  subtitle,
  actions,
  children,
  className = '',
  bodyClassName = '',
  noPadding = false,
}: SectionCardProps) {
  const hasHeader = Boolean(title || subtitle || actions);

  return (
    <section
      className={`rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text)] shadow-[var(--scms-shadow-card)] ${className}`.trim()}
    >
      {hasHeader ? (
        <div className="flex flex-col justify-between gap-3 border-b border-[var(--scms-border)] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="min-w-0 space-y-0.5">
            {title ? (
              <h2 className="text-base font-bold tracking-tight text-[var(--scms-text)]">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="text-xs leading-relaxed text-[var(--scms-text-muted)]">{subtitle}</p>
            ) : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={`${noPadding ? '' : 'p-5 sm:p-6'} ${bodyClassName}`.trim()}>{children}</div>
    </section>
  );
}
