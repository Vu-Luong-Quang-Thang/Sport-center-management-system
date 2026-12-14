import { apiClient } from '@/lib/apiClient';
import type {
  ClassActionResponse,
  ClassDetail,
  ClassItem,
  ClassQueryFilter,
  CoachSportAssignment,
  CreateClassProposalRequest,
  CreateClassRequest,
  FacilityOption,
  RejectClassProposalRequest,
  RoomAvailability,
  SchedulePreviewRequest,
  SchedulePreviewResult,
  SportCoachOption,
  SportOption,
  UpdateClassRequest,
} from '../types/scheduling';

export const schedulingApi = {
  previewSchedule: (payload: SchedulePreviewRequest) =>
    apiClient.post<SchedulePreviewResult>('/api/classes/schedule-preview', payload),

  getClasses: (filter?: ClassQueryFilter) =>
    apiClient.get<ClassItem[]>('/api/classes', {
      query: filter
        ? {
            sportId: filter.sportId,
            facilityId: filter.facilityId,
            coachId: filter.coachId,
            from: filter.from,
            to: filter.to,
            level: filter.level,
            room: filter.room,
            status: filter.status,
            approvalStatus: filter.approvalStatus,
          }
        : undefined,
    }),

  getAvailableClasses: (filter?: ClassQueryFilter) =>
    apiClient.get<ClassItem[]>('/api/classes/available', {
      query: filter
        ? {
            sportId: filter.sportId,
            facilityId: filter.facilityId,
            coachId: filter.coachId,
            from: filter.from,
            to: filter.to,
            level: filter.level,
            room: filter.room,
          }
        : undefined,
    }),

  getClassDetail: (classId: string) =>
    apiClient.get<ClassDetail>(`/api/classes/${classId}`),

  createClasses: (payload: CreateClassRequest) =>
    apiClient.post<ClassItem[]>('/api/classes', payload),

  updateClass: (classId: string, payload: UpdateClassRequest) =>
    apiClient.put<ClassItem>(`/api/classes/${classId}`, payload),

  cancelClass: (classId: string) =>
    apiClient.post<ClassActionResponse>(`/api/classes/${classId}/cancel`),

  proposeClasses: (payload: CreateClassProposalRequest) =>
    apiClient.post<ClassItem[]>('/api/classes/proposals', payload),

  getMyProposals: (approvalStatus?: string) =>
    apiClient.get<ClassItem[]>('/api/classes/proposals/my', {
      query: approvalStatus ? { approvalStatus } : undefined,
    }),

  getPendingProposals: () =>
    apiClient.get<ClassItem[]>('/api/classes/proposals/pending'),

  withdrawProposal: (classId: string) =>
    apiClient.delete<ClassActionResponse>(`/api/classes/proposals/${classId}`),

  approveClass: (classId: string) =>
    apiClient.put<ClassActionResponse>(`/api/classes/${classId}/approve`),

  rejectClass: (classId: string, payload: RejectClassProposalRequest) =>
    apiClient.put<ClassActionResponse>(`/api/classes/${classId}/reject`, payload),

  getSports: (includeInactive = false) =>
    apiClient.get<SportOption[]>('/api/sports', {
      query: includeInactive ? { includeInactive: true } : undefined,
    }),

  getFacilities: (includeInactive = false) =>
    apiClient.get<FacilityOption[]>('/api/facilities', {
      query: includeInactive ? { includeInactive: true } : undefined,
    }),

  getSportCoaches: (sportId: string, includeInactive = false) =>
    apiClient.get<SportCoachOption[]>(`/api/sports/${sportId}/coaches`, {
      query: includeInactive ? { includeInactive: true } : undefined,
    }),

  getCoachSports: (coachId: string, includeInactive = false) =>
    apiClient.get<CoachSportAssignment>(`/api/coaches/${coachId}/sports`, {
      query: includeInactive ? { includeInactive: true } : undefined,
    }),

  getRoomAvailability: (facilityId: string, roomId: string, date: string, coachId?: string) =>
    apiClient.get<RoomAvailability>(`/api/facilities/${facilityId}/rooms/${roomId}/availability`, {
      query: { date, ...(coachId ? { coachId } : {}) },
    }),
};
