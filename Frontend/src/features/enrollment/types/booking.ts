// ASP.NET currently serializes these enums as numbers (no JsonStringEnumConverter).
export enum BookingOutcome {
  Confirmed,
  Waitlisted,
  AlreadyBooked,
  AlreadyWaitlisted,
  ClassNotFound,
  ClassUnavailable,
  BookingNotFound,
  Cancelled,
}

export enum BookingStatus {
  Pending,
  Confirmed,
  Waiting,
  Cancelled,
  Rejected,
  ClassCancelled,
}

export interface AvailableClass {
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
  classType: string;
  className: string;
  scheduleTime: string;
  endsAt: string;
  durationMinutes: number;
  capacity: number;
  currentEnrolled: number;
  availableSpots: number;
  status: boolean;
  approvalStatus: string;
  level: string | null;
  room: string | null;
  roomMaxCapacity: number | null;
  createdAt: string;
}

export interface BookingResult {
  outcome: BookingOutcome;
  classId: string;
  bookingId: string | null;
  promotedMemberId: string | null;
}

export interface ScheduleEntry {
  classId: string;
  sportId: string | null;
  coachId: string | null;
  facilityId: string | null;
  roomId: string | null;
  seriesId: string | null;
  sessionNumber: number | null;
  classType: string;
  className: string;
  roomName: string | null;
  roomMaxCapacity: number | null;
  startsAt: string;
  endsAt: string;
  isCancelled: boolean;
  bookingStatus: BookingStatus | null;
}

export interface UserDirectoryEntry {
  id: string;
  fullName: string;
  email: string | null;
  phoneNumber: string | null;
  role: string;
  isActive: boolean;
  memberCode: string | null;
}

export interface ClassFilters {
  from?: string;
  to?: string;
  level?: string;
}
