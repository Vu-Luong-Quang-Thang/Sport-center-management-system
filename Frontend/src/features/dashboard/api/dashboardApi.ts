import { apiClient } from '@/lib/apiClient';
import { normalizeRole, USER_ROLES, type UserRole } from '@/lib/roles';

export interface DashboardUserItem {
  id: string;
  fullName: string;
  role: string;
  isActive: boolean;
}

export interface DashboardClassItem {
  id: string;
  sportName: string | null;
  facilityName: string | null;
  coachId: string | null;
  coachName: string | null;
  className: string;
  scheduleTime: string;
  endsAt: string;
  capacity: number;
  currentEnrolled: number;
  availableSpots: number;
  approvalStatus: string;
  level: string | null;
  room: string | null;
}

export interface DashboardScheduleEntry {
  classId: string;
  className: string;
  startsAt: string;
  endsAt: string;
  bookingStatus: number | null;
}

export interface DashboardSubscriptionItem {
  id: string;
  packageName: string | null;
  billingPeriod: string | null;
  totalAmount: number;
  paymentStatus: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface DashboardCountItem {
  id: string;
  name?: string;
  isActive?: boolean;
}

export interface SportClassShare {
  sportName: string;
  classCount: number;
  percentage: number;
}

export interface RoleDashboardSnapshot {
  users: DashboardUserItem[];
  activeMembersCount: number;
  totalMembersCount: number;
  activeCoachesCount: number;
  availableClasses: DashboardClassItem[];
  pendingProposals: DashboardClassItem[];
  myProposals: DashboardClassItem[];
  personalSchedule: DashboardScheduleEntry[];
  subscriptions: DashboardSubscriptionItem[];
  activeSubscription: DashboardSubscriptionItem | null;
  sportsCount: number;
  facilitiesCount: number;
  packagesCount: number;
  totalOpenSeats: number;
  occupancyPercent: number;
  sportBreakdown: SportClassShare[];
  hadPartialError: boolean;
}

function isFutureIso(iso: string): boolean {
  const ts = Date.parse(iso);
  return !Number.isNaN(ts) && ts >= Date.now();
}

function buildSportBreakdown(classes: DashboardClassItem[]): SportClassShare[] {
  if (classes.length === 0) return [];
  const counts = new Map<string, number>();

  for (const item of classes) {
    const label = item.sportName?.trim() || 'Chưa phân loại';
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const total = classes.length;

  if (sorted.length <= 5) {
    return sorted.map(([sportName, classCount]) => ({
      sportName,
      classCount,
      percentage: Math.round((classCount / total) * 100),
    }));
  }

  const topFour = sorted.slice(0, 4);
  const restCount = sorted.slice(4).reduce((sum, [, count]) => sum + count, 0);

  return [
    ...topFour.map(([sportName, classCount]) => ({
      sportName,
      classCount,
      percentage: Math.round((classCount / total) * 100),
    })),
    {
      sportName: 'Khác',
      classCount: restCount,
      percentage: Math.round((restCount / total) * 100),
    },
  ];
}

function pickActiveSubscription(
  subscriptions: DashboardSubscriptionItem[],
): DashboardSubscriptionItem | null {
  const now = Date.now();
  const active = subscriptions
    .filter((sub) => {
      if (!sub.isActive) return false;
      const end = Date.parse(sub.endDate);
      return Number.isNaN(end) || end >= now;
    })
    .sort((a, b) => Date.parse(b.endDate) - Date.parse(a.endDate));

  return active[0] ?? null;
}

export async function fetchRoleDashboardSnapshot(
  role: UserRole,
  signal?: AbortSignal,
): Promise<RoleDashboardSnapshot> {
  const [classesRes, sportsRes, facilitiesRes, packagesRes] = await Promise.allSettled([
    apiClient.get<DashboardClassItem[]>('/api/classes/available', { signal }),
    apiClient.get<DashboardCountItem[]>('/api/sports', { skipAuth: true, signal }),
    apiClient.get<DashboardCountItem[]>('/api/facilities', { skipAuth: true, signal }),
    apiClient.get<DashboardCountItem[]>('/api/packages', { skipAuth: true, signal }),
  ]);

  let hadPartialError =
    classesRes.status === 'rejected' ||
    sportsRes.status === 'rejected' ||
    facilitiesRes.status === 'rejected' ||
    packagesRes.status === 'rejected';

  const availableClasses =
    classesRes.status === 'fulfilled' && Array.isArray(classesRes.value)
      ? [...classesRes.value].sort(
          (a, b) => Date.parse(a.scheduleTime) - Date.parse(b.scheduleTime),
        )
      : [];
  const sportsCount =
    sportsRes.status === 'fulfilled' && Array.isArray(sportsRes.value) ? sportsRes.value.length : 0;
  const facilitiesCount =
    facilitiesRes.status === 'fulfilled' && Array.isArray(facilitiesRes.value)
      ? facilitiesRes.value.length
      : 0;
  const packagesCount =
    packagesRes.status === 'fulfilled' && Array.isArray(packagesRes.value)
      ? packagesRes.value.length
      : 0;

  let users: DashboardUserItem[] = [];
  let pendingProposals: DashboardClassItem[] = [];
  let myProposals: DashboardClassItem[] = [];
  let personalSchedule: DashboardScheduleEntry[] = [];
  let subscriptions: DashboardSubscriptionItem[] = [];

  if (role === USER_ROLES.CENTER_MANAGER) {
    const [usersRes, pendingRes] = await Promise.allSettled([
      apiClient.get<DashboardUserItem[]>('/api/users', { signal }),
      apiClient.get<DashboardClassItem[]>('/api/classes/proposals/pending', { signal }),
    ]);
    if (usersRes.status === 'fulfilled' && Array.isArray(usersRes.value)) {
      users = usersRes.value;
    } else {
      hadPartialError = true;
    }
    if (pendingRes.status === 'fulfilled' && Array.isArray(pendingRes.value)) {
      pendingProposals = pendingRes.value;
    } else {
      hadPartialError = true;
    }
  } else if (role === USER_ROLES.RECEPTIONIST) {
    const [usersRes] = await Promise.allSettled([
      apiClient.get<DashboardUserItem[]>('/api/users', { signal }),
    ]);
    if (usersRes.status === 'fulfilled' && Array.isArray(usersRes.value)) {
      users = usersRes.value;
    } else {
      hadPartialError = true;
    }
  } else if (role === USER_ROLES.COACH) {
    const [scheduleRes, myProposalsRes] = await Promise.allSettled([
      apiClient.get<DashboardScheduleEntry[]>('/api/schedule/coach', { signal }),
      apiClient.get<DashboardClassItem[]>('/api/classes/proposals/my', { signal }),
    ]);
    if (scheduleRes.status === 'fulfilled' && Array.isArray(scheduleRes.value)) {
      personalSchedule = [...scheduleRes.value].sort(
        (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
      );
    } else {
      hadPartialError = true;
    }
    if (myProposalsRes.status === 'fulfilled' && Array.isArray(myProposalsRes.value)) {
      myProposals = myProposalsRes.value;
    } else {
      hadPartialError = true;
    }
  } else if (role === USER_ROLES.MEMBER) {
    const [scheduleRes, subsRes] = await Promise.allSettled([
      apiClient.get<DashboardScheduleEntry[]>('/api/schedule/member', { signal }),
      apiClient.get<DashboardSubscriptionItem[]>('/api/subscriptions/me', { signal }),
    ]);
    if (scheduleRes.status === 'fulfilled' && Array.isArray(scheduleRes.value)) {
      personalSchedule = [...scheduleRes.value].sort(
        (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
      );
    } else {
      hadPartialError = true;
    }
    if (subsRes.status === 'fulfilled' && Array.isArray(subsRes.value)) {
      subscriptions = subsRes.value;
    } else {
      hadPartialError = true;
    }
  }

  const members = users.filter((u) => normalizeRole(u.role) === USER_ROLES.MEMBER);
  const activeMembersCount = members.filter((u) => u.isActive).length;
  const activeCoachesCount = users.filter(
    (u) => normalizeRole(u.role) === USER_ROLES.COACH && u.isActive,
  ).length;

  const totalOpenSeats = availableClasses.reduce(
    (sum, item) => sum + Math.max(0, item.availableSpots || 0),
    0,
  );
  const totalEnrolled = availableClasses.reduce(
    (sum, item) => sum + Math.max(0, item.currentEnrolled || 0),
    0,
  );
  const totalCapacity = availableClasses.reduce(
    (sum, item) => sum + Math.max(0, item.capacity || 0),
    0,
  );
  const occupancyPercent =
    totalCapacity > 0 ? Math.min(100, Math.round((totalEnrolled / totalCapacity) * 100)) : 0;

  return {
    users,
    activeMembersCount,
    totalMembersCount: members.length,
    activeCoachesCount,
    availableClasses,
    pendingProposals,
    myProposals,
    personalSchedule: personalSchedule.filter((entry) => isFutureIso(entry.startsAt)),
    subscriptions,
    activeSubscription: pickActiveSubscription(subscriptions),
    sportsCount,
    facilitiesCount,
    packagesCount,
    totalOpenSeats,
    occupancyPercent,
    sportBreakdown: buildSportBreakdown(availableClasses),
    hadPartialError,
  };
}
