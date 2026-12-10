import { Toaster } from 'sonner';
import { AuthProvider } from '@/features/auth';
import { AppRouter } from '@/routes/AppRouter';

export function App() {
  return (
    <AuthProvider>
      <AppRouter />
      <Toaster
        position="top-right"
        richColors
        closeButton
        toastOptions={{
          classNames: {
            toast: 'font-sans rounded-xl shadow-lg',
          },
        }}
      />
    </AuthProvider>
  );
}
