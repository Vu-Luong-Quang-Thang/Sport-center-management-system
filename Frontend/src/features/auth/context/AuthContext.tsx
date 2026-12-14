import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AUTH_UNAUTHORIZED_EVENT, ApiError } from '@/lib/apiClient';
import { extractCoachIdFromToken } from '@/lib/jwt';
import { normalizeRole, type UserRole } from '@/lib/roles';
import {
  SESSION_STORAGE_KEY,
  clearStoredSession,
  readStoredSession,
  writeStoredSession,
  type AuthUser,
  type StoredAuthSession,
} from '@/lib/storage';
import { authApi, type LoginPayload, type RegisterPayload } from '../api/authApi';

interface AuthContextValue {
  user: AuthUser | null;
  role: UserRole | null;
  coachId: string | null;
  accessToken: string | null;
  expiresAtUtc: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  loginWithGoogle: (credential: string) => Promise<AuthUser>;
  registerWithGoogle: (credential: string) => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredAuthSession | null>(() => readStoredSession());
  const [isLoading, setIsLoading] = useState<boolean>(() => readStoredSession() !== null);

  const applySession = useCallback((next: StoredAuthSession) => {
    writeStoredSession(next);
    setSession(next);
  }, []);

  const logout = useCallback(() => {
    clearStoredSession();
    setSession(null);
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    const current = readStoredSession();
    if (!current) {
      setSession(null);
      return null;
    }

    try {
      const freshUser = await authApi.getMe();
      const updated: StoredAuthSession = {
        ...current,
        user: freshUser,
      };
      applySession(updated);
      return freshUser;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404)) {
        logout();
      }
      return null;
    }
  }, [applySession, logout]);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      const existing = readStoredSession();
      if (!existing) {
        if (active) {
          setIsLoading(false);
        }
        return;
      }

      try {
        const freshUser = await authApi.getMe();
        if (!active) return;

        const updated: StoredAuthSession = {
          ...existing,
          user: freshUser,
        };
        writeStoredSession(updated);
        setSession(updated);
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404)) {
          clearStoredSession();
          setSession(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== null && event.key !== SESSION_STORAGE_KEY) {
        return;
      }

      setSession(readStoredSession());
    };

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [logout]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<AuthUser> => {
      const response = await authApi.login(payload);
      applySession({
        accessToken: response.accessToken,
        expiresAtUtc: response.expiresAtUtc,
        user: response.user,
      });
      return response.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<AuthUser> => {
      const response = await authApi.register(payload);
      applySession({
        accessToken: response.accessToken,
        expiresAtUtc: response.expiresAtUtc,
        user: response.user,
      });
      return response.user;
    },
    [applySession],
  );

  const loginWithGoogle = useCallback(
    async (credential: string): Promise<AuthUser> => {
      const response = await authApi.loginWithGoogle(credential);
      applySession({
        accessToken: response.accessToken,
        expiresAtUtc: response.expiresAtUtc,
        user: response.user,
      });
      return response.user;
    },
    [applySession],
  );

  const registerWithGoogle = useCallback(
    async (credential: string): Promise<AuthUser> => {
      const response = await authApi.registerWithGoogle(credential);
      applySession({
        accessToken: response.accessToken,
        expiresAtUtc: response.expiresAtUtc,
        user: response.user,
      });
      return response.user;
    },
    [applySession],
  );

  const role = useMemo(() => normalizeRole(session?.user.role), [session?.user.role]);
  const coachId = useMemo(() => extractCoachIdFromToken(session?.accessToken), [session?.accessToken]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      role,
      coachId,
      accessToken: session?.accessToken ?? null,
      expiresAtUtc: session?.expiresAtUtc ?? null,
      isAuthenticated: Boolean(session?.accessToken && session?.user),
      isLoading,
      login,
      register,
      loginWithGoogle,
      registerWithGoogle,
      logout,
      refreshUser,
    }),
    [
      session,
      role,
      coachId,
      isLoading,
      login,
      register,
      loginWithGoogle,
      registerWithGoogle,
      logout,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider.');
  }
  return context;
}
