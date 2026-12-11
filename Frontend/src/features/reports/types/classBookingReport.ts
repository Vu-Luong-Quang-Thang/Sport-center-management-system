import type { PagedResult } from '@/features/payments';

export type ClassReportExportFormat = 'pdf' | 'xlsx' | 'csv';

export interface ClassReportQuery {
  from?: string;
  to?: string;
  sportId?: string;
  facilityId?: string;
  room?: string;
  approvalStatus?: string;
}

export interface ClassGroupUtilization {
  id: string | null;
  name: string;
  activeClasses: number;
  capacity: number;
  currentEnrolled: number;
  occupancyPercent: number;
}

export interface FacilityRoomUtilization {
  facilityId: string | null;
  facilityName: string;
  room: string;
  activeClasses: number;
  pendingClasses: number;
  cancelledClasses: number;
  capacity: number;
  currentEnrolled: number;
  occupancyPercent: number;
}

export interface PeakHourOccupancyItem {
  hour: number;
  timeSlotLabel: string;
  activeClasses: number;
  capacity: number;
  currentEnrolled: number;
  occupancyPercent: number;
  isPeak: boolean;
}

export interface ClassStatusBreakdownItem {
  status: string;
  displayName: string;
  count: number;
  sharePercent: number;
}

export interface ClassFillRateItem {
  classId: string;
  className: string;
  sportId: string | null;
  sportName: string;
  facilityId: string | null;
  facilityName: string;
  room: string | null;
  coachId: string | null;
  coachName: string | null;
  scheduleTimeUtc: string;
  scheduleTimeLocal: string;
  durationMinutes: number;
  lifecycleStatus: string;
  approvalStatus: string;
  status: boolean;
  capacity: number;
  currentEnrolled: number;
  availableSpots: number;
  fillRatePercent: number;
}

export interface ClassReportSummary {
  fromUtc: string;
  toUtc: string;
  fromDate: string;
  toDate: string;
  generatedAtUtc: string;
  totalClasses: number;
  activeClasses: number;
  pendingClasses: number;
  rejectedClasses: number;
  cancelledClasses: number;
  capacity: number;
  currentEnrolled: number;
  occupancyPercent: number;
  averageClassFillRatePercent: number;
  cancellationRatePercent: number;
  proposalRejectionRatePercent: number;
  fullClassesCount: number;
  emptyClassesCount: number;
  peakHour: PeakHourOccupancyItem | null;
  bySport: ClassGroupUtilization[];
  byFacility: ClassGroupUtilization[];
  byFacilityRoom: FacilityRoomUtilization[];
  peakHours: PeakHourOccupancyItem[];
  statusBreakdown: ClassStatusBreakdownItem[];
  classFillRates: ClassFillRateItem[];
}

export interface BookingReportQuery {
  from?: string;
  to?: string;
}

export interface ClassBookingReconciliationItem {
  classId: string;
  className: string;
  scheduleTimeUtc: string;
  capacity: number;
  recordedEnrolled: number;
  occupyingBookings: number;
  waitingBookings: number;
  cancelledBookings: number;
  hasDiscrepancy: boolean;
}

export interface BookingReportSummary {
  fromUtc: string;
  toUtc: string;
  total: number;
  pending: number;
  confirmed: number;
  waiting: number;
  cancelled: number;
  rejected: number;
  classCancelled: number;
  occupyingSeats: number;
  cancellationRatePercent: number;
  discrepancyClassesCount: number;
  reconciliation: ClassBookingReconciliationItem[];
}

export interface AuditLogQuery {
  entityType?: string;
  action?: string;
  actorId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldValue: string | null;
  newValue: string | null;
  ipAddress: string | null;
  createdAtUtc: string;
}

export type AuditLogPage = PagedResult<AuditLogItem>;
