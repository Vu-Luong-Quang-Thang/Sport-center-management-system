import type { ComponentType } from 'react';
import {
  BarChart3,
  Building2,
  CalendarDays,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  Receipt,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ALL_ROLES,
  FRONT_DESK_ROLES,
  STAFF_ROLES,
  USER_ROLES,
  getRoleHomePath,
  type UserRole,
} from '@/lib/roles';

export const PAYMENT_ROLES: readonly UserRole[] = [
  USER_ROLES.CENTER_MANAGER,
  USER_ROLES.RECEPTIONIST,
  USER_ROLES.MEMBER,
];

export interface NavigationItem {
  id: string;
  label: string;
  to: string;
  section: 'overview' | 'flow1' | 'flow2' | 'flow3' | 'account';
  icon: ComponentType<{ className?: string }>;
  roles: readonly UserRole[];
  exact?: boolean;
}

export const SECTION_LABELS: Record<NavigationItem['section'], string> = {
  overview: 'Tổng quan',
  flow1: 'Hội viên & Gói tập',
  flow2: 'Bộ môn & Lớp học',
  flow3: 'Thanh toán & Báo cáo',
  account: 'Tài khoản',
};

/**
 * Single source of truth for Sidebar navigation and role-based route access checks.
 * Flow 3 (Payments & Reports) and Flow 4 (Check-in, Attendance & Training) modules
 * should register new sections/items here instead of duplicating lists in AppLayout.
 */
export function getNavigationItems(role: UserRole | null): NavigationItem[] {
  const homePath = getRoleHomePath(role);

  return [
    {
      id: 'dashboard',
      label: 'Tổng quan',
      to: homePath,
      section: 'overview',
      icon: LayoutDashboard,
      roles: ALL_ROLES,
      exact: true,
    },
    {
      id: 'memberships',
      label: role === USER_ROLES.COACH ? 'Hồ sơ cá nhân' : 'Hồ sơ & Gói tập',
      to: '/memberships',
      section: role === USER_ROLES.COACH ? 'account' : 'flow1',
      icon: CreditCard,
      roles: ALL_ROLES,
    },
    {
      id: 'front-desk',
      label: 'Đăng ký tại quầy',
      to: '/front-desk',
      section: 'flow1',
      icon: UserCheck,
      roles: FRONT_DESK_ROLES,
    },
    {
      id: 'users',
      label: 'Quản lý tài khoản',
      to: '/users',
      section: 'flow1',
      icon: Users,
      roles: [USER_ROLES.CENTER_MANAGER],
    },
    {
      id: 'catalog',
      label: 'Bộ môn & Cơ sở',
      to: '/catalog',
      section: 'flow2',
      icon: Building2,
      roles: ALL_ROLES,
    },
    {
      id: 'scheduling',
      label: role === USER_ROLES.RECEPTIONIST ? 'Lịch lớp trung tâm' : 'Lịch lớp & Đề xuất',
      to: '/scheduling',
      section: 'flow2',
      icon: CalendarDays,
      roles: STAFF_ROLES,
    },
    {
      id: 'enrollment',
      label:
        role === USER_ROLES.COACH
          ? 'Lịch giảng dạy'
          : role === USER_ROLES.RECEPTIONIST
            ? 'Đặt lớp hộ'
            : 'Đặt lớp & Lịch học',
      to: '/bookings',
      section: 'flow2',
      icon: ShieldCheck,
      roles: ALL_ROLES,
    },
    {
      id: 'payments',
      label: 'Thanh toán & Hóa đơn',
      to: '/payments',
      section: 'flow3',
      icon: Receipt,
      roles: PAYMENT_ROLES,
    },
    {
      id: 'reports',
      label: 'Báo cáo & Nhật ký',
      to: '/reports',
      section: 'flow3',
      icon: BarChart3,
      roles: [USER_ROLES.CENTER_MANAGER],
    },
    {
      id: 'change-password',
      label: 'Đổi mật khẩu',
      to: '/change-password',
      section: 'account',
      icon: KeyRound,
      roles: ALL_ROLES,
    },
  ];
}

const ROUTE_ACCESS_RULES: ReadonlyArray<{ prefix: string; roles: readonly UserRole[] }> = [
  { prefix: '/dashboard/manager', roles: [USER_ROLES.CENTER_MANAGER] },
  { prefix: '/dashboard/receptionist', roles: [USER_ROLES.RECEPTIONIST] },
  { prefix: '/dashboard/coach', roles: [USER_ROLES.COACH] },
  { prefix: '/dashboard/member', roles: [USER_ROLES.MEMBER] },
  { prefix: '/users', roles: [USER_ROLES.CENTER_MANAGER] },
  { prefix: '/front-desk', roles: FRONT_DESK_ROLES },
  { prefix: '/scheduling', roles: STAFF_ROLES },
  { prefix: '/catalog', roles: ALL_ROLES },
  { prefix: '/memberships', roles: ALL_ROLES },
  { prefix: '/bookings', roles: ALL_ROLES },
  { prefix: '/payments', roles: PAYMENT_ROLES },
  { prefix: '/reports', roles: [USER_ROLES.CENTER_MANAGER] },
  { prefix: '/change-password', roles: ALL_ROLES },
];

export function canRoleAccessPath(role: UserRole | null, pathname: string): boolean {
  if (!role || !pathname) {
    return false;
  }

  const matched = ROUTE_ACCESS_RULES.find(
    (rule) => pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`),
  );

  return matched ? matched.roles.includes(role) : false;
}

