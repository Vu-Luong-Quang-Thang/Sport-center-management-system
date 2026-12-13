import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { AlertBanner, Button, ModalDialog } from '@/components/ui';

interface ReasonOrConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  confirmTone?: 'danger' | 'primary';
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (reason?: string) => void | Promise<void>;
}

export function ReasonOrConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  confirmTone = 'danger',
  requireReason = false,
  reasonLabel = 'Lý do',
  reasonPlaceholder = 'Nhập lý do cụ thể...',
  submitting,
  error,
  onClose,
  onConfirm,
}: ReasonOrConfirmModalProps) {
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setValidationError(null);
    }
  }, [open]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (requireReason && reason.trim().length === 0) {
      setValidationError(`Vui lòng nhập ${reasonLabel.toLowerCase()}.`);
      return;
    }
    setValidationError(null);
    void onConfirm(requireReason ? reason.trim() : undefined);
  };

  return (
    <ModalDialog
      open={open}
      onClose={submitting ? () => {} : onClose}
      title={title}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] p-3.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--scms-danger)]" />
          <p className="text-xs leading-relaxed text-[var(--scms-text)]">{description}</p>
        </div>

        {error ? <AlertBanner variant="error" message={error} /> : null}
        {validationError ? <AlertBanner variant="error" message={validationError} /> : null}

        {requireReason ? (
          <div className="space-y-1.5">
            <label htmlFor="modal-reason-input" className="scms-label">
              {reasonLabel} <span className="text-[var(--scms-danger)]">*</span>
            </label>
            <textarea
              id="modal-reason-input"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              className="scms-textarea"
            />
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2.5 border-t border-[var(--scms-border)] pt-4">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
            Hủy bỏ
          </Button>
          <Button
            variant={confirmTone === 'danger' ? 'danger' : 'primary'}
            size="sm"
            type="submit"
            loading={submitting}
          >
            {confirmLabel}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
