import { apiClient } from '@/lib/apiClient';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string | null;
  phoneNumber: string | null;
  role: string;
  isActive: boolean;
  avatarUrl: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  emergencyContact: string | null;
  memberCode: string | null;
  address: string | null;
  trainingGoal: string | null;
  trainingLevel: string | null;
  coachSpecialties: string | null;
  coachCertifications: string | null;
  coachExperienceYears: number | null;
  coachBio: string | null;
}

export interface UserProfileUpdate {
  fullName: string;
  email?: string | null;
  phoneNumber?: string | null;
  avatarUrl?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  emergencyContact?: string | null;
  address?: string | null;
  trainingGoal?: string | null;
  trainingLevel?: string | null;
  coachSpecialties?: string | null;
  coachCertifications?: string | null;
  coachExperienceYears?: number | null;
  coachBio?: string | null;
}

export interface PackageFeature {
  id: string;
  text: string;
  isHighlighted: boolean;
}

export interface SportItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
}

export interface MembershipBenefit {
  id: string;
  type: string;
  description: string;
}

export interface PackageItem {
  id: string;
  name: string;
  tagline: string | null;
  packageType: string;
  monthlyPrice: number | null;
  yearlyPrice: number | null;
  description: string | null;
  isActive: boolean;
  tierRank?: number;
  catalogJson: string | null;
  features: PackageFeature[];
  benefits: MembershipBenefit[];
  sportIds: string[];
}

export interface PackageWrite {
  id?: string;
  name: string;
  tagline: string | null;
  packageType: string;
  monthlyPrice: number | null;
  yearlyPrice: number | null;
  description: string | null;
  catalogJson: string | null;
  isActive?: boolean;
  features: Array<{ text: string; isHighlighted: boolean }>;
  benefits: Array<{ type: string; description: string }>;
  sportIds: string[];
}

export interface SubscriptionItem {
  id: string;
  userId: string;
  packageId: string | null;
  packageName: string | null;
  billingPeriod: string | null;
  totalAmount: number;
  paymentMethod: string | null;
  paymentStatus: string;
  startDate: string;
  endDate: string;
  autoRenew: boolean;
  isActive: boolean;
  quantity: number;
  changeType: string;
  creditApplied: number;
}

export interface UpgradePreviewRequest {
  targetPackageId: string;
  billingPeriod: 'monthly' | 'yearly';
  quantity?: number;
}

export interface UpgradePreviewResponse {
  currentSubscriptionId: string;
  currentPackageName: string;
  targetPackageId: string;
  targetPackageName: string;
  billingPeriod: string;
  quantity: number;
  totalDays: number;
  usedDays: number;
  remainingDays: number;
  originalAmount: number;
  usedValue: number;
  creditApplied: number;
  targetGrossAmount: number;
  targetDiscountAmount: number;
  targetNetAmount: number;
  amountDue: number;
  newStartDate: string;
  newEndDate: string;
}

export interface UpgradeSubscriptionRequest {
  targetPackageId: string;
  billingPeriod: 'monthly' | 'yearly';
  quantity?: number;
  paymentMethod?: string;
}

export interface FrontDeskRegistration {
  fullName: string;
  email: string;
  phoneNumber: string;
  dateOfBirth: string | null;
  gender: string | null;
  emergencyContact: string | null;
  address: string | null;
  packageId: string;
  billingPeriod: 'monthly' | 'yearly';
  quantity?: number;
  paymentMethod: 'cash' | 'bank_transfer';
}

export interface CreateStaffAccount {
  fullName: string;
  email: string;
  role: 'coach' | 'receptionist';
  phoneNumber: string | null;
  dateOfBirth: string | null;
  gender: string | null;
}

export interface FrontDeskRegistrationResult {
  userId: string;
  memberCode: string;
  fullName: string;
  subscription: SubscriptionItem;
}

export const membershipApi = {
  getMyProfile: () => apiClient.get<UserProfile>('/api/users/me'),
  updateMyProfile: (request: UserProfileUpdate) =>
    apiClient.put<UserProfile>('/api/users/me/profile', request),
  getUsers: () => apiClient.get<UserProfile[]>('/api/users'),
  getUser: (id: string) => apiClient.get<UserProfile>(`/api/users/${id}`),
  createStaffAccount: (request: CreateStaffAccount) => apiClient.post<UserProfile>('/api/users/staff', request),
  updateUserProfile: (id: string, request: UserProfileUpdate) =>
    apiClient.put<UserProfile>(`/api/users/${id}/profile`, request),
  deleteUser: (id: string) => apiClient.delete<void>(`/api/users/${id}`),
  updateUserRole: (id: string, role: string) =>
    apiClient.put<void>(`/api/users/${id}/role`, { role }),
  updateUserStatus: (id: string, isActive: boolean) =>
    apiClient.put<void>(`/api/users/${id}/status`, { isActive }),
  getPackages: () => apiClient.get<PackageItem[]>('/api/packages', { skipAuth: true }),
  getSports: (includeInactive = false) =>
    apiClient.get<SportItem[]>('/api/sports', { query: { includeInactive } }),
  getPackagesForManagement: () => apiClient.get<PackageItem[]>('/api/packages/manage'),
  getPackage: (id: string) =>
    apiClient.get<PackageItem>(`/api/packages/${encodeURIComponent(id)}`, { skipAuth: true }),
  createPackage: (request: PackageWrite) => apiClient.post<PackageItem>('/api/packages', request),
  updatePackage: (id: string, request: PackageWrite) =>
    apiClient.put<PackageItem>(`/api/packages/${encodeURIComponent(id)}`, request),
  suspendPackage: (id: string) =>
    apiClient.post<PackageItem>(`/api/packages/${encodeURIComponent(id)}/suspend`),
  reactivatePackage: (id: string) =>
    apiClient.post<PackageItem>(`/api/packages/${encodeURIComponent(id)}/reactivate`),
  deletePackage: (id: string) =>
    apiClient.delete<{ id: string; softDisabled: boolean }>(`/api/packages/${encodeURIComponent(id)}`),
  getMySubscriptions: () => apiClient.get<SubscriptionItem[]>('/api/subscriptions/me'),
  subscribe: (packageId: string, billingPeriod: string, paymentMethod: string, quantity = 1) =>
    apiClient.post<SubscriptionItem>('/api/subscriptions', {
      packageId,
      billingPeriod,
      paymentMethod,
      quantity,
    }),
  renew: (id: string, billingPeriod: string, paymentMethod: string, quantity = 1) =>
    apiClient.post<SubscriptionItem>(`/api/subscriptions/${id}/renew`, {
      billingPeriod,
      paymentMethod,
      quantity,
    }),
  previewUpgrade: (subscriptionId: string, request: UpgradePreviewRequest) =>
    apiClient.post<UpgradePreviewResponse>(
      `/api/subscriptions/${subscriptionId}/upgrade-preview`,
      request,
    ),
  upgradeSubscription: (subscriptionId: string, request: UpgradeSubscriptionRequest) =>
    apiClient.post<SubscriptionItem>(`/api/subscriptions/${subscriptionId}/upgrade`, request),
  cancel: (id: string) => apiClient.delete<SubscriptionItem>(`/api/subscriptions/${id}`),
  suspendSubscription: (id: string) => apiClient.post<SubscriptionItem>(`/api/subscriptions/${id}/suspend`),
  reactivateSubscription: (id: string) =>
    apiClient.post<SubscriptionItem>(`/api/subscriptions/${id}/reactivate`),
  registerAtFrontDesk: (request: FrontDeskRegistration) =>
    apiClient.post<FrontDeskRegistrationResult>('/api/reception/members', request),
};
