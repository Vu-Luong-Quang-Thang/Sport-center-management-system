import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export interface AlertBannerProps {
  variant: 'error' | 'success' | 'info' | 'warning';
  title?: string;
  message: string;
}

const STYLES = {
  error:
    'border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] text-[var(--scms-danger-text)]',
  success:
    'border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] text-[var(--scms-success-text)]',
  info: 'border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] text-[var(--scms-info-text)]',
  warning:
    'border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] text-[var(--scms-warn-text)]',
} as const;

const ICON_COLORS = {
  error: 'text-[var(--scms-danger)]',
  success: 'text-[var(--scms-success)]',
  info: 'text-[var(--scms-info)]',
  warning: 'text-[var(--scms-warn)]',
} as const;

export function AlertBanner({ variant, title, message }: AlertBannerProps) {
  const Icon =
    variant === 'error'
      ? AlertCircle
      : variant === 'success'
        ? CheckCircle2
        : variant === 'warning'
          ? AlertTriangle
          : Info;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-[var(--scms-radius-btn)] border px-4 py-3 text-sm ${STYLES[variant]}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${ICON_COLORS[variant]}`} aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        {title ? <p className="font-bold text-[var(--scms-text)]">{title}</p> : null}
        <p className="leading-relaxed">{message}</p>
      </div>
    </div>
  );
}
