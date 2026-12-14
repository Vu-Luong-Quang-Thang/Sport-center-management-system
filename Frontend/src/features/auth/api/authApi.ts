import { apiClient } from '@/lib/apiClient';
import type { AuthUser } from '@/lib/storage';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phoneNumber?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  roleName?: string | null;
}

export interface GoogleAuthPayload {
  credential: string;
}

export interface AuthResponseDto {
  accessToken: string;
  expiresAtUtc: string;
  user: AuthUser;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface VerifyOtpTokenPayload {
  email: string;
  token: string;
}

export interface ResetPasswordPayload {
  email: string;
  token: string;
  newPassword: string;
}

export interface RequestEmailVerificationPayload {
  email: string;
}

export interface VerifyEmailPayload {
  email: string;
  token: string;
}

export interface AccountActionResponseDto {
  message: string;
  expiresAtUtc?: string | null;
}

export interface HealthStatusDto {
  status?: string;
  service?: string;
  timestampUtc?: string;
}

export const authApi = {
  login: (payload: LoginPayload) =>
    apiClient.post<AuthResponseDto>('/api/auth/login', payload, { skipAuth: true }),

  register: (payload: RegisterPayload) =>
    apiClient.post<AuthResponseDto>('/api/auth/register', payload, { skipAuth: true }),

  loginWithGoogle: (credential: string) =>
    apiClient.post<AuthResponseDto>(
      '/api/auth/google',
      { credential } satisfies GoogleAuthPayload,
      { skipAuth: true },
    ),

  registerWithGoogle: (credential: string) =>
    apiClient.post<AuthResponseDto>(
      '/api/auth/google/register',
      { credential } satisfies GoogleAuthPayload,
      { skipAuth: true },
    ),

  getMe: () => apiClient.get<AuthUser>('/api/auth/me'),

  changePassword: (payload: ChangePasswordPayload) =>
    apiClient.post<AccountActionResponseDto>('/api/auth/change-password', payload, {
      suppressUnauthorizedEvent: true,
    }),

  forgotPassword: (payload: ForgotPasswordPayload) =>
    apiClient.post<AccountActionResponseDto>('/api/auth/forgot-password', payload, { skipAuth: true }),

  verifyResetToken: (payload: VerifyOtpTokenPayload) =>
    apiClient.post<AccountActionResponseDto>('/api/auth/verify-reset-token', payload, { skipAuth: true }),

  resetPassword: (payload: ResetPasswordPayload) =>
    apiClient.post<AccountActionResponseDto>('/api/auth/reset-password', payload, { skipAuth: true }),

  requestEmailVerification: (payload: RequestEmailVerificationPayload) =>
    apiClient.post<AccountActionResponseDto>('/api/auth/request-email-verification', payload, {
      skipAuth: true,
    }),

  verifyEmail: (payload: VerifyEmailPayload) =>
    apiClient.post<AccountActionResponseDto>('/api/auth/verify-email', payload, { skipAuth: true }),

  checkHealth: () => apiClient.get<HealthStatusDto>('/health', { skipAuth: true }),
};
