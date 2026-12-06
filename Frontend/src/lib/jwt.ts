interface DecodedJwtPayload {
  sub?: string;
  email?: string;
  role?: string;
  coach_id?: string;
  exp?: number;
  [key: string]: unknown;
}

export function decodeJwtPayload(token: string | null | undefined): DecodedJwtPayload | null {
  if (!token) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length < 2) {
    return null;
  }

  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const binary = window.atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as unknown;
    return typeof parsed === 'object' && parsed !== null ? (parsed as DecodedJwtPayload) : null;
  } catch {
    return null;
  }
}

export function extractCoachIdFromToken(token: string | null | undefined): string | null {
  const payload = decodeJwtPayload(token);
  const raw = payload?.coach_id;
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
}

