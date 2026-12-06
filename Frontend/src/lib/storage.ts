export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  role: string;
  memberCode: string | null;
  avatarUrl: string | null;
}

export interface StoredAuthSession {
  accessToken: string;
  expiresAtUtc: string;
  user: AuthUser;
}

export const SESSION_STORAGE_KEY = 'smartgym.auth.session';

export function readStoredSession(): StoredAuthSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
    if (!parsed.accessToken || !parsed.user?.id || !parsed.user?.email) {
      return null;
    }

    if (parsed.expiresAtUtc) {
      const expiresAt = Date.parse(parsed.expiresAtUtc);
      if (!Number.isNaN(expiresAt) && expiresAt <= Date.now()) {
        clearStoredSession();
        return null;
      }
    }

    return parsed as StoredAuthSession;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: StoredAuthSession): void {
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredSession(): void {
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
}

export function getStoredAccessToken(): string | null {
  return readStoredSession()?.accessToken ?? null;
}
