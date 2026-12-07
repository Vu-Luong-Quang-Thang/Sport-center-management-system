import { AlertBanner } from './AlertBanner';
import { ApiError } from '@/lib/apiClient';

interface ApiProblemAlertProps {
  error: unknown;
  fallback: string;
}

export function ApiProblemAlert({ error, fallback }: ApiProblemAlertProps) {
  const apiError = error instanceof ApiError ? error : null;
  const message = apiError?.message ?? (error instanceof Error ? error.message : typeof error === 'string' ? error : fallback);
  const fieldErrors = Object.entries(apiError?.problem?.errors ?? {});

  return (
    <div className="space-y-2">
      <AlertBanner variant="error" message={message} />
      {fieldErrors.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-white px-4 py-3 text-sm text-rose-800">
          <p className="font-semibold">Chi tiết cần kiểm tra</p>
          <ul className="mt-1 list-inside list-disc space-y-1">
            {fieldErrors.flatMap(([field, messages]) =>
              messages.map((fieldMessage, index) => (
                <li key={`${field}-${index}`}><span className="font-medium">{field}:</span> {fieldMessage}</li>
              )),
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
