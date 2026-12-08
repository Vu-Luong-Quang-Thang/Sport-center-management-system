export const USER_ROLES = {
  CENTER_MANAGER: 'center_manager',
  RECEPTIONIST: 'receptionist',
  COACH: 'coach',
  MEMBER: 'member',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const ALL_ROLES: readonly UserRole[] = [
  USER_ROLES.CENTER_MANAGER,
  USER_ROLES.RECEPTIONIST,
  USER_ROLES.COACH,
  USER_ROLES.MEMBER,
];

export const STAFF_ROLES: readonly UserRole[] = [
  USER_ROLES.CENTER_MANAGER,
  USER_ROLES.RECEPTIONIST,
  USER_ROLES.COACH,
];

export const FRONT_DESK_ROLES: readonly UserRole[] = [
  USER_ROLES.CENTER_MANAGER,
  USER_ROLES.RECEPTIONIST,
];

export const PAYMENT_ROLES: readonly UserRole[] = [
  ...FRONT_DESK_ROLES,
  USER_ROLES.MEMBER,
];

export function normalizeRole(rawRole: string | null | undefined): UserRole | null {
  if (!rawRole) {
    return null;
  }

  const cleaned = rawRole.trim().toLowerCase().replace(/[\s-]+/g, '_');
  switch (cleaned) {
    case 'center_manager':
    case 'centermanager':
    case 'manager':
      return USER_ROLES.CENTER_MANAGER;
    case 'receptionist':
      return USER_ROLES.RECEPTIONIST;
    case 'coach':
      return USER_ROLES.COACH;
    case 'member':
      return USER_ROLES.MEMBER;
    default:
      return null;
  }
}

export const ROLE_LABELS: Record<UserRole, string> = {
  [USER_ROLES.CENTER_MANAGER]: 'Quản lý trung tâm',
  [USER_ROLES.RECEPTIONIST]: 'Lễ tân',
  [USER_ROLES.COACH]: 'Huấn luyện viên',
  [USER_ROLES.MEMBER]: 'Hội viên',
};

export const ROLE_HOME_PATHS: Record<UserRole, string> = {
  [USER_ROLES.CENTER_MANAGER]: '/dashboard/manager',
  [USER_ROLES.RECEPTIONIST]: '/dashboard/receptionist',
  [USER_ROLES.COACH]: '/dashboard/coach',
  [USER_ROLES.MEMBER]: '/dashboard/member',
};

export function getRoleHomePath(role: string | null | undefined): string {
  const normalized = normalizeRole(role);
  return normalized ? ROLE_HOME_PATHS[normalized] : '/dashboard/member';
}
