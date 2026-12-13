import { AlertBanner } from './AlertBanner';
import { ApiError } from '@/lib/apiClient';

export interface ApiProblemAlertProps {
  error: unknown;
  fallback: string;
}

export function ApiProblemAlert({ error, fallback }: ApiProblemAlertProps) {
  const apiError = error instanceof ApiError ? error : null;
  const message =
    apiError?.message ??
    (error instanceof Error ? error.message : typeof error === 'string' ? error : fallback);
  const fieldErrors = Object.entries(apiError?.problem?.errors ?? {});

  return (
    <div className="space-y-2">
      <AlertBanner variant="error" message={message} />
      {fieldErrors.length > 0 && (
        <div className="rounded-[var(--scms-radius-btn)] border border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] px-4 py-3 text-sm text-[var(--scms-danger-text)]">
          <p className="font-bold text-[var(--scms-text)]">Chi tiết cần kiểm tra</p>
          <ul className="mt-1.5 list-inside list-disc space-y-1 text-xs leading-relaxed">
            {fieldErrors.flatMap(([field, messages]) =>
              messages.map((fieldMessage, index) => (
                <li key={`${field}-${index}`}>
                  <span className="font-semibold text-[var(--scms-text)]">{field}:</span>{' '}
                  {fieldMessage}
                </li>
              )),
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
