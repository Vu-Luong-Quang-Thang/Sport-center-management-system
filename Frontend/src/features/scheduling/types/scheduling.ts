export type ScheduleType = 'ONE_TIME' | 'RECURRING';

export type ScheduleEndMode = 'BY_WEEKS' | 'BY_END_DATE' | 'BY_SESSIONS';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn';

export interface SchedulePreviewRequest {
  scheduleType: ScheduleType;
  startDate: string;
  startTime: string;
  durationMinutes: number;
  daysOfWeek?: number[];
  endMode?: ScheduleEndMode;
  weeks?: number;
  endDate?: string;
  totalSessions?: number;
}

export interface ScheduledSessionPreview {
  sessionNumber: number;
  startAt: string;
  endAt: string;
}

export interface SchedulePreviewResult {
  isValid: boolean;
  errors: string[];
  sessions: ScheduledSessionPreview[];
  calculatedEndDate: string | null;
  totalSessions: number;
}

export interface CreateClassRequest {
  sportId: string;
  facilityId: string;
  coachId: string;
  className: string;
  scheduleType: ScheduleType;
  startDate: string;
  startTime: string;
  durationMinutes: number;
  capacity: number;
  level?: string | null;
  room?: string | null;
  roomId?: string | null;
  classType?: string | null;
  daysOfWeek?: number[];
  endMode?: ScheduleEndMode;
  weeks?: number;
  endDate?: string;
  totalSessions?: number;
}

export type CreateClassProposalRequest = Omit<CreateClassRequest, 'coachId'>;

export interface UpdateClassRequest {
  sportId: string;
  facilityId: string;
  coachId: string;
  className: string;
  scheduleTime: string;
  durationMinutes: number;
  capacity: number;
  level?: string | null;
  room?: string | null;
  roomId?: string | null;
  reason?: string | null;
}

export interface RejectClassProposalRequest {
  reason: string;
}

export interface ClassQueryFilter {
  sportId?: string;
  facilityId?: string;
  coachId?: string;
  from?: string;
  to?: string;
  level?: string;
  room?: string;
  status?: boolean;
  approvalStatus?: string;
}

export interface ClassItem {
  id: string;
  sportId: string | null;
  sportName: string | null;
  facilityId: string | null;
  facilityName: string | null;
  coachId: string | null;
  coachName: string | null;
  className: string;
  scheduleTime: string;
  endsAt: string;
  durationMinutes: number;
  capacity: number;
  currentEnrolled: number;
  availableSpots: number;
  status: boolean;
  approvalStatus: ApprovalStatus | string;
  level: string | null;
  room: string | null;
  roomId?: string | null;
  classType?: string | null;
  createdAt: string;
}

export interface BusyTimeSlot {
  classId: string;
  className: string;
  conflictSource: 'room' | 'coach' | 'both' | string;
  startAt: string;
  endAt: string;
  startTimeLabel: string;
  endTimeLabel: string;
}

export interface FreeTimeSlot {
  startTimeLabel: string;
  endTimeLabel: string;
  durationMinutes: number;
}

export interface RoomAvailability {
  facilityId: string;
  roomId: string;
  roomName: string;
  maxCapacity: number;
  date: string;
  busySlots: BusyTimeSlot[];
  freeSlots: FreeTimeSlot[];
}

export interface EnrolledMemberSummary {
  userId: string;
  fullName: string;
  memberCode: string | null;
  bookingStatus: string;
}

export interface ClassDetail extends ClassItem {
  enrolledMembers: EnrolledMemberSummary[];
}

export interface ClassActionResponse {
  id: string;
  approvalStatus: string;
  status: boolean;
  message: string;
  affectedBookings: number;
}

export interface SportOption {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
}

export interface FacilityOption {
  id: string;
  name: string;
  address: string | null;
  hotline: string | null;
  imageUrl: string | null;
  isActive: boolean;
}

export interface SportCoachOption {
  coachId: string;
  userId: string;
  fullName: string;
  email: string | null;
  specialty: string | null;
  experienceYears: number | null;
  rating: number | null;
  isActive: boolean;
}

export interface CoachSportAssignment {
  coachId: string;
  userId: string;
  coachName: string;
  coachActive: boolean;
  sports: SportOption[];
}

/**
 * Matches .NET System.DayOfWeek numeric values (0 = Sunday .. 6 = Saturday)
 * ordered Monday-first for Vietnamese weekly scheduling UI.
 */
export const DAY_OF_WEEK_OPTIONS: ReadonlyArray<{ value: number; shortLabel: string; fullLabel: string }> = [
  { value: 1, shortLabel: 'T2', fullLabel: 'Thứ 2' },
  { value: 2, shortLabel: 'T3', fullLabel: 'Thứ 3' },
  { value: 3, shortLabel: 'T4', fullLabel: 'Thứ 4' },
  { value: 4, shortLabel: 'T5', fullLabel: 'Thứ 5' },
  { value: 5, shortLabel: 'T6', fullLabel: 'Thứ 6' },
  { value: 6, shortLabel: 'T7', fullLabel: 'Thứ 7' },
  { value: 0, shortLabel: 'CN', fullLabel: 'Chủ nhật' },
];

export const CLASS_LEVEL_SUGGESTIONS: readonly string[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'All Levels',
];
