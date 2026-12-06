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
import { normalizeRole, type UserRole } from '@/lib/roles';
import {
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
  accessToken: string | null;
  expiresAtUtc: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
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

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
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

  const role = useMemo(() => normalizeRole(session?.user.role), [session?.user.role]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      role,
      accessToken: session?.accessToken ?? null,
      expiresAtUtc: session?.expiresAtUtc ?? null,
      isAuthenticated: Boolean(session?.accessToken && session?.user),
      isLoading,
      login,
      register,
      logout,
      refreshUser,
    }),
    [session, role, isLoading, login, register, logout, refreshUser],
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
