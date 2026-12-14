import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

const MAX_WIDTH_CLASSES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
} as const;

export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'lg',
}: ModalDialogProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scms-modal-title"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[var(--scms-backdrop)] backdrop-blur-xs transition-opacity"
      />

      <div
        className={`relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] text-[var(--scms-text)] shadow-[var(--scms-shadow-modal)] ${MAX_WIDTH_CLASSES[maxWidth]}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--scms-border)] px-5 py-4 sm:px-6">
          <div className="min-w-0 space-y-0.5">
            <h2
              id="scms-modal-title"
              className="text-lg font-bold tracking-tight text-[var(--scms-text)]"
            >
              {title}
            </h2>
            {subtitle ? <p className="text-xs text-[var(--scms-text-muted)]">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-[var(--scms-radius-btn)] p-1.5 text-[var(--scms-text-muted)] transition-colors hover:bg-[var(--scms-surface-alt)] hover:text-[var(--scms-text)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">{children}</div>

        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-5 py-3.5 sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
