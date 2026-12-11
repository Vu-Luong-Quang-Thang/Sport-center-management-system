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
      <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/25">
        <span className="font-display text-xl font-extrabold tracking-tight">SG</span>
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-ping rounded-2xl bg-emerald-500/25"
        />
      </div>
      <p className="mt-5 text-sm font-semibold text-slate-700">{message}</p>
      <p className="mt-1 text-xs text-slate-400">SmartGym · Hệ thống quản lý trung tâm thể thao</p>
    </div>
  );
}
