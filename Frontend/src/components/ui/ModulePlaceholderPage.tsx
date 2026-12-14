import { Layers } from 'lucide-react';

export interface ModulePlaceholderPageProps {
  title: string;
  trackLabel: string;
  issueNumber: number;
  folderPath: string;
  description: string;
  endpoints: string[];
}

export function ModulePlaceholderPage({
  title,
  trackLabel,
  issueNumber,
  folderPath,
  description,
  endpoints,
}: ModulePlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-6 shadow-[var(--scms-shadow-card)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] px-3 py-1 text-xs font-semibold text-[var(--scms-accent-text)]">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {trackLabel} · Issue #{issueNumber}
            </span>
            <h1 className="pt-1 text-2xl font-extrabold tracking-tight text-[var(--scms-text)]">
              {title}
            </h1>
            <p className="max-w-2xl text-sm text-[var(--scms-text-muted)]">{description}</p>
          </div>
          <code className="rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-3 py-1.5 text-xs font-medium text-[var(--scms-accent-text)]">
            {folderPath}
          </code>
        </div>

        <div className="mt-6 rounded-[var(--scms-radius-btn)] border border-dashed border-[var(--scms-border-strong)] bg-[var(--scms-surface-alt)] p-5">
          <p className="text-xs font-semibold tracking-wider text-[var(--scms-text-muted)] uppercase">
            Backend APIs đã sẵn sàng để tích hợp
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {endpoints.map((ep) => (
              <li
                key={ep}
                className="rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface)] px-3 py-2 font-mono text-xs text-[var(--scms-text-secondary)]"
              >
                {ep}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
