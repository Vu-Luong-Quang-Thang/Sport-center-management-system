import { AuthProvider } from '@/features/auth';
import { ThemeProvider } from '@/lib/theme';
import { AppRouter } from '@/routes/AppRouter';

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ThemeProvider>
  );
}
