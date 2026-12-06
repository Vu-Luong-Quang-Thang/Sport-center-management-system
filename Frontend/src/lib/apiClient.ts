import { getApiBaseUrl } from './env';
import { getStoredAccessToken } from './storage';

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string[]>;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly problem?: ProblemDetails;

  constructor(message: string, status: number, problem?: ProblemDetails) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }
}

export const AUTH_UNAUTHORIZED_EVENT = 'smartgym:auth:unauthorized';

type QueryValue = string | number | boolean | null | undefined;

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  query?: Record<string, QueryValue>;
  skipAuth?: boolean;
  suppressUnauthorizedEvent?: boolean;
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${base}${normalizedPath}`);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

function extractErrorMessage(problem: ProblemDetails | undefined, status: number): string {
  if (problem?.detail && problem.detail.trim().length > 0) {
    return problem.detail;
  }

  if (problem?.errors) {
    const firstKey = Object.keys(problem.errors)[0];
    const firstMsg = firstKey ? problem.errors[firstKey]?.[0] : undefined;
    if (firstMsg) {
      return firstMsg;
    }
  }

  if (problem?.title && problem.title.trim().length > 0) {
    return problem.title;
  }

  if (status === 401) {
    return 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.';
  }

  if (status === 403) {
    return 'Bạn không có quyền thực hiện thao tác này.';
  }

  return `Yêu cầu thất bại (HTTP ${status}).`;
}

async function request<T>(method: string, path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { body, query, skipAuth, suppressUnauthorizedEvent, headers: customHeaders, ...rest } = options;

  const headers = new Headers(customHeaders);
  headers.set('Accept', 'application/json, application/problem+json');

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = skipAuth ? null : getStoredAccessToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
      ...rest,
    });
  } catch {
    throw new ApiError(
      `Không thể kết nối tới máy chủ API (${getApiBaseUrl()}). Hãy kiểm tra Backend đã chạy chưa.`,
      0,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json') || contentType.includes('+json');
  const payload = isJson ? await response.json().catch(() => undefined) : await response.text().catch(() => '');

  if (!response.ok) {
    const problem = typeof payload === 'object' && payload !== null ? (payload as ProblemDetails) : undefined;
    const message = extractErrorMessage(problem, response.status);

    if (response.status === 401 && !skipAuth && !suppressUnauthorizedEvent) {
      window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
    }

    throw new ApiError(message, response.status, problem);
  }

  return payload as T;
}

export const apiClient = {
  get: <T>(path: string, options?: ApiRequestOptions) => request<T>('GET', path, options),
  post: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    request<T>('POST', path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    request<T>('PUT', path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    request<T>('PATCH', path, { ...options, body }),
  delete: <T>(path: string, options?: ApiRequestOptions) => request<T>('DELETE', path, options),
};
