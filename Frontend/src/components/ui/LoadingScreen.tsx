interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({ message = 'Đang xác thực phiên đăng nhập...' }: LoadingScreenProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6">
      <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25">
        <span className="text-xl font-extrabold tracking-tight">SC</span>
      </div>
      <p className="mt-4 text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
