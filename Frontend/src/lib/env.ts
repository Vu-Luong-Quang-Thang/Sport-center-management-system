const DEFAULT_LOCAL_API_URL = 'http://localhost:5000';

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

export function getApiBaseUrl(): string {
  const useLocalRaw = import.meta.env.VITE_USE_LOCAL;
  const useLocal = useLocalRaw === undefined || useLocalRaw.toLowerCase() !== 'false';

  if (useLocal) {
    const localUrl = import.meta.env.VITE_LOCAL_API_URL?.trim();
    return trimTrailingSlash(localUrl || DEFAULT_LOCAL_API_URL);
  }

  const deployUrl = import.meta.env.VITE_DEPLOY_API_URL?.trim();
  return trimTrailingSlash(deployUrl || DEFAULT_LOCAL_API_URL);
}

export function getGoogleClientId(): string {
  const env = import.meta.env as Record<string, string | undefined>;
  return env.VITE_GOOGLE_CLIENT_ID?.trim() ?? '';
}
