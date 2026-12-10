import { apiClient, ApiError } from '@/lib/apiClient';
import { USER_ROLES, type UserRole } from '@/lib/roles';
import type { AvailableClass, ScheduleEntry } from '@/features/enrollment/types/booking';
import type { PackageItem, SubscriptionItem, UserProfile } from '@/features/memberships/api/membershipApi';
import type { ClassItem, FacilityOption, SportOption } from '@/features/scheduling/types/scheduling';

export interface DashboardSnapshot {
  users: UserProfile[] | null;
  classes: ClassItem[] | null;
  availableClasses: AvailableClass[] | null;
  pendingProposals: ClassItem[] | null;
  myProposals: ClassItem[] | null;
  sports: SportOption[] | null;
  facilities: FacilityOption[] | null;
  packages: PackageItem[] | null;
  mySubscriptions: SubscriptionItem[] | null;
  personalSchedule: ScheduleEntry[] | null;
  totalRequested: number;
  failedRequests: number;
  errorMessage: string | null;
}

function createEmptySnapshot(): DashboardSnapshot {
  return {
    users: null,
    classes: null,
    availableClasses: null,
    pendingProposals: null,
    myProposals: null,
    sports: null,
    facilities: null,
    packages: null,
    mySubscriptions: null,
    personalSchedule: null,
    totalRequested: 0,
    failedRequests: 0,
    errorMessage: null,
  };
}

function isAbortError(reason: unknown): boolean {
  return reason instanceof DOMException && reason.name === 'AbortError';
}

function extractReadableError(reason: unknown): string {
  if (reason instanceof ApiError) {
    return reason.message;
  }
  if (reason instanceof Error && reason.message.trim().length > 0) {
    return reason.message;
  }
  return 'Không thể kết nối tới máy chủ dữ liệu. Vui lòng thử lại sau ít phút.';
}

type FetchEntry<K extends keyof DashboardSnapshot> = {
  key: K;
  promise: Promise<DashboardSnapshot[K]>;
  ignoreForbidden?: boolean;
};

export async function fetchRoleDashboardSnapshot(
  role: UserRole,
  signal?: AbortSignal,
): Promise<DashboardSnapshot> {
  const entries: Array<FetchEntry<keyof DashboardSnapshot>> = [];

  if (role === USER_ROLES.CENTER_MANAGER) {
    entries.push(
      { key: 'users', promise: apiClient.get<UserProfile[]>('/api/users', { signal }) },
      { key: 'classes', promise: apiClient.get<ClassItem[]>('/api/classes', { signal }) },
      {
        key: 'pendingProposals',
        promise: apiClient.get<ClassItem[]>('/api/classes/proposals/pending', { signal }),
      },
      { key: 'sports', promise: apiClient.get<SportOption[]>('/api/sports', { signal }) },
      {
        key: 'facilities',
        promise: apiClient.get<FacilityOption[]>('/api/facilities', { signal }),
      },
      {
        key: 'packages',
        promise: apiClient.get<PackageItem[]>('/api/packages/manage', { signal }),
      },
    );
  } else if (role === USER_ROLES.RECEPTIONIST) {
    entries.push(
      {
        key: 'availableClasses',
        promise: apiClient.get<AvailableClass[]>('/api/classes/available', { signal }),
      },
      {
        key: 'packages',
        promise: apiClient.get<PackageItem[]>('/api/packages', { skipAuth: true, signal }),
      },
      { key: 'sports', promise: apiClient.get<SportOption[]>('/api/sports', { signal }) },
      {
        key: 'facilities',
        promise: apiClient.get<FacilityOption[]>('/api/facilities', { signal }),
      },
      {
        key: 'users',
        promise: apiClient.get<UserProfile[]>('/api/users', { signal }),
        ignoreForbidden: true,
      },
    );
  } else if (role === USER_ROLES.COACH) {
    entries.push(
      {
        key: 'personalSchedule',
        promise: apiClient.get<ScheduleEntry[]>('/api/schedule/coach', { signal }),
      },
      {
        key: 'myProposals',
        promise: apiClient.get<ClassItem[]>('/api/classes/proposals/my', { signal }),
      },
      {
        key: 'availableClasses',
        promise: apiClient.get<AvailableClass[]>('/api/classes/available', { signal }),
      },
      { key: 'sports', promise: apiClient.get<SportOption[]>('/api/sports', { signal }) },
    );
  } else {
    entries.push(
      {
        key: 'mySubscriptions',
        promise: apiClient.get<SubscriptionItem[]>('/api/subscriptions/me', { signal }),
      },
      {
        key: 'personalSchedule',
        promise: apiClient.get<ScheduleEntry[]>('/api/schedule/member', { signal }),
      },
      {
        key: 'availableClasses',
        promise: apiClient.get<AvailableClass[]>('/api/classes/available', { signal }),
      },
      {
        key: 'packages',
        promise: apiClient.get<PackageItem[]>('/api/packages', { skipAuth: true, signal }),
      },
    );
  }

  const results = await Promise.allSettled(entries.map((entry) => entry.promise));
  const snapshot = createEmptySnapshot();
  snapshot.totalRequested = entries.length;

  results.forEach((result, index) => {
    const entry = entries[index];
    if (result.status === 'fulfilled') {
      (snapshot as unknown as Record<string, unknown>)[entry.key] = result.value;
      return;
    }

    if (isAbortError(result.reason)) {
      throw result.reason;
    }

    if (entry.ignoreForbidden && result.reason instanceof ApiError && result.reason.status === 403) {
      return;
    }

    snapshot.failedRequests += 1;
    if (!snapshot.errorMessage) {
      snapshot.errorMessage = extractReadableError(result.reason);
    }
  });

  return snapshot;
}
