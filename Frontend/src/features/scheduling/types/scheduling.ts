export type ScheduleType = 'ONE_TIME' | 'RECURRING';

export type ScheduleEndMode = 'BY_WEEKS' | 'BY_END_DATE' | 'BY_SESSIONS';

export type ClassTypeValue = 'group' | 'private';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn';

export interface CatalogOptionItem {
  value: string;
  label: string;
}

export interface CatalogOptionsResponse {
  trainingGoals: CatalogOptionItem[];
  trainingLevels: CatalogOptionItem[];
  classTypes: CatalogOptionItem[];
  roomTypes: CatalogOptionItem[];
  packageFacilityScopes: CatalogOptionItem[];
  subscriptionChangeTypes: CatalogOptionItem[];
  invoiceTypes: CatalogOptionItem[];
}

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
  facilityId?: string;
  roomId?: string;
  coachId?: string;
  room?: string | null;
  excludeClassId?: string;
}

export interface ScheduleConflictDetail {
  sessionNumber: number;
  conflictType: 'room' | 'coach' | 'room_and_coach' | string;
  conflictingClassId: string;
  conflictingClassName: string;
  roomName: string | null;
  coachName: string | null;
  startAt: string;
  endAt: string;
  approvalStatus: string;
  message: string;
}

export interface ScheduledSessionPreview {
  sessionNumber: number;
  startAt: string;
  endAt: string;
  hasConflict?: boolean;
  conflicts?: ScheduleConflictDetail[] | null;
}

export interface SchedulePreviewResult {
  isValid: boolean;
  errors: string[];
  sessions: ScheduledSessionPreview[];
  calculatedEndDate: string | null;
  totalSessions: number;
  hasConflicts?: boolean;
  conflictCount?: number;
  conflicts?: ScheduleConflictDetail[] | null;
}

export interface CreateClassRequest {
  sportId: string;
  facilityId: string;
  coachId: string;
  roomId?: string | null;
  classType?: ClassTypeValue;
  className: string;
  scheduleType: ScheduleType;
  startDate: string;
  startTime: string;
  durationMinutes: number;
  capacity: number;
  level?: string | null;
  room?: string | null;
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
  roomId?: string | null;
  classType?: ClassTypeValue;
  className: string;
  scheduleTime: string;
  durationMinutes: number;
  capacity: number;
  level?: string | null;
  room?: string | null;
  reason?: string | null;
}

export interface RejectClassProposalRequest {
  reason: string;
}

export interface ClassQueryFilter {
  sportId?: string;
  facilityId?: string;
  coachId?: string;
  roomId?: string;
  classType?: ClassTypeValue | string;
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
  roomId: string | null;
  seriesId: string | null;
  sessionNumber: number | null;
  classType: ClassTypeValue | string;
  className: string;
  scheduleTime: string;
  endsAt: string;
  durationMinutes: number;
  configuredCapacity: number;
  capacity: number;
  effectiveCapacity: number;
  currentEnrolled: number;
  availableSpots: number;
  status: boolean;
  approvalStatus: ApprovalStatus | string;
  level: string | null;
  room: string | null;
  roomMaxCapacity: number | null;
  createdAt: string;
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
  supportsPrivateClass?: boolean;
  requiresPrivateClass?: boolean;
}

export interface FacilityOption {
  id: string;
  name: string;
  address: string | null;
  hotline: string | null;
  imageUrl: string | null;
  isActive: boolean;
}

export interface FacilitySportOption {
  sportId: string;
  sportName: string;
  description: string | null;
  imageUrl: string | null;
  sportIsActive: boolean;
  supportsPrivateClass: boolean;
  requiresPrivateClass: boolean;
  isOfferedAtFacility: boolean;
}

export interface FacilitySportsResponse {
  facilityId: string;
  facilityName: string;
  sports: FacilitySportOption[];
}

export interface RoomSportSummary {
  id: string;
  name: string;
  isActive: boolean;
}

export interface RoomOption {
  id: string;
  facilityId: string;
  facilityName: string;
  name: string;
  maxCapacity: number;
  roomType: string;
  sportId: string | null;
  sportName: string | null;
  sports: RoomSportSummary[];
  isMultiPurpose: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface RoomAvailabilitySlot {
  startAt: string;
  endAt: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface RoomBusySlot {
  classId: string;
  className: string;
  sportName: string | null;
  coachName: string | null;
  approvalStatus: string;
  conflictSource: 'room' | 'coach' | 'room_and_coach' | string;
  startAt: string;
  endAt: string;
  startTime: string;
  endTime: string;
}

export interface RoomAvailabilityResponse {
  facilityId: string;
  facilityName: string;
  roomId: string;
  roomName: string;
  roomMaxCapacity: number;
  date: string;
  openingTime: string;
  closingTime: string;
  busySlots: RoomBusySlot[];
  freeSlots: RoomAvailabilitySlot[];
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
  facilityId?: string | null;
  facilityName?: string | null;
}

export interface CoachSportAssignment {
  coachId: string;
  userId: string;
  coachName: string;
  coachActive: boolean;
  sports: SportOption[];
  facilityId: string | null;
  facilityName: string | null;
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
