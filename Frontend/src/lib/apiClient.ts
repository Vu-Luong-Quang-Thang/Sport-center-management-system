import { getApiBaseUrl } from './env';
import { normalizeApiErrorMessage } from './errorMessages';
import { getStoredAccessToken } from './storage';

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  message?: string;
  instance?: string;
  errors?: Record<string, string[]>;
  conflicts?: unknown[];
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

type QueryScalar = string | number | boolean | null | undefined;
type QueryValue = QueryScalar | readonly QueryScalar[];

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
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null && item !== '') {
            url.searchParams.append(key, String(item));
          }
        }
      } else if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

function extractErrorMessage(problem: ProblemDetails | undefined, status: number): string {
  if (problem?.detail && problem.detail.trim().length > 0) {
    return normalizeApiErrorMessage(problem.detail, status);
  }

  if (problem?.message && problem.message.trim().length > 0) {
    return normalizeApiErrorMessage(problem.message, status);
  }

  if (problem?.errors) {
    const firstKey = Object.keys(problem.errors)[0];
    const firstMsg = firstKey ? problem.errors[firstKey]?.[0] : undefined;
    if (firstMsg) {
      return normalizeApiErrorMessage(firstMsg, status);
    }
  }

  if (problem?.title && problem.title.trim().length > 0) {
    return normalizeApiErrorMessage(problem.title, status);
  }

  return normalizeApiErrorMessage(undefined, status);
}

async function performFetch(
  method: string,
  path: string,
  options: ApiRequestOptions = {},
  defaultAccept = 'application/json, application/problem+json',
): Promise<Response> {
  const { body, query, skipAuth, headers: customHeaders, ...rest } = options;

  const headers = new Headers(customHeaders);
  if (!headers.has('Accept')) {
    headers.set('Accept', defaultAccept);
  }

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = skipAuth ? null : getStoredAccessToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  try {
    return await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
      ...rest,
    });
  } catch {
    throw new ApiError(
      'Không thể kết nối tới máy chủ hệ thống. Vui lòng kiểm tra kết nối mạng hoặc thử lại sau.',
      0,
    );
  }
}

async function parseErrorResponse(
  response: Response,
  options: ApiRequestOptions,
): Promise<never> {
  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json') || contentType.includes('+json');
  const payload = isJson ? await response.json().catch(() => undefined) : undefined;
  const problem = typeof payload === 'object' && payload !== null ? (payload as ProblemDetails) : undefined;
  const message = extractErrorMessage(problem, response.status);

  if (response.status === 401 && !options.skipAuth && !options.suppressUnauthorizedEvent) {
    window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
  }

  throw new ApiError(message, response.status, problem);
}

async function request<T>(method: string, path: string, options: ApiRequestOptions = {}): Promise<T> {
  const response = await performFetch(method, path, options);

  if (!response.ok) {
    await parseErrorResponse(response, options);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json') || contentType.includes('+json');
  if (!isJson) {
    const text = await response.text().catch(() => '');
    return (text.length === 0 ? undefined : text) as T;
  }

  return (await response.json()) as T;
}

async function getBlob(path: string, options: ApiRequestOptions = {}): Promise<Blob> {
  const response = await performFetch('GET', path, options, '*/*');
  if (!response.ok) {
    await parseErrorResponse(response, options);
  }

  return response.blob();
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
  getBlob,
};
