export interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({ message = 'Đang xác thực phiên đăng nhập...' }: LoadingScreenProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex min-h-screen flex-col items-center justify-center bg-[var(--scms-bg)] px-6 text-[var(--scms-text)]"
    >
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute h-20 w-20 animate-ping rounded-2xl bg-[var(--scms-accent)]/25"
        />
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--scms-accent)] text-[var(--scms-accent-ink)] shadow-lg">
          <span className="font-display text-2xl font-extrabold tracking-tight">SG</span>
        </div>
      </div>
      <p className="mt-5 text-sm font-semibold text-[var(--scms-text-secondary)]">{message}</p>
      <div className="mt-3 h-1.5 w-36 overflow-hidden rounded-full bg-[var(--scms-border)]">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-[var(--scms-accent-hover)]" />
      </div>
    </div>
  );
}
