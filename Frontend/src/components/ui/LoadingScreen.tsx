interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({ message = 'Đang xác thực phiên đăng nhập…' }: LoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6"
    >
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className="h-16 w-16 animate-spin rounded-full border-3 border-emerald-600/20 border-t-emerald-600"
        />
        <div className="absolute inset-2 flex items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm shadow-emerald-600/25">
          <span className="font-display text-sm font-extrabold tracking-tight" translate="no">
            SG
          </span>
        </div>
      </div>
      <p className="mt-5 font-display text-sm font-semibold text-slate-700">{message}</p>
    </div>
  );
}
