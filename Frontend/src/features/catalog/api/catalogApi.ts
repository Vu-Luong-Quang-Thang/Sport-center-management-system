import { apiClient } from '@/lib/apiClient';
import type {
  CoachQualification,
  CoachSportAssignment,
  FacilityDeleteResult,
  FacilityItem,
  FacilityWritePayload,
  SportCoachSummary,
  SportDeleteResult,
  SportItem,
  SportPricingResponse,
  SportWritePayload,
} from '../types/catalog';

export const catalogApi = {
  // ── Sports ──
  getSports(includeInactive = false): Promise<SportItem[]> {
    return apiClient.get<SportItem[]>('/api/sports', {
      query: includeInactive ? { includeInactive: true } : undefined,
    });
  },

  getSport(id: string, includeInactive = false): Promise<SportItem> {
    return apiClient.get<SportItem>(`/api/sports/${id}`, {
      query: includeInactive ? { includeInactive: true } : undefined,
    });
  },

  getSportPricing(sportId: string): Promise<SportPricingResponse> {
    return apiClient.get<SportPricingResponse>(`/api/sports/${sportId}/pricing`);
  },

  getSportCoaches(sportId: string, includeInactive = false): Promise<SportCoachSummary[]> {
    return apiClient.get<SportCoachSummary[]>(`/api/sports/${sportId}/coaches`, {
      query: includeInactive ? { includeInactive: true } : undefined,
    });
  },

  createSport(payload: SportWritePayload): Promise<SportItem> {
    return apiClient.post<SportItem>('/api/sports', payload);
  },

  updateSport(id: string, payload: SportWritePayload): Promise<SportItem> {
    return apiClient.put<SportItem>(`/api/sports/${id}`, payload);
  },

  deactivateSport(id: string): Promise<SportItem> {
    return apiClient.post<SportItem>(`/api/sports/${id}/deactivate`);
  },

  reactivateSport(id: string): Promise<SportItem> {
    return apiClient.post<SportItem>(`/api/sports/${id}/reactivate`);
  },

  deleteSport(id: string): Promise<SportDeleteResult> {
    return apiClient.delete<SportDeleteResult>(`/api/sports/${id}`);
  },

  // ── Facilities ──
  getFacilities(includeInactive = false): Promise<FacilityItem[]> {
    return apiClient.get<FacilityItem[]>('/api/facilities', {
      query: includeInactive ? { includeInactive: true } : undefined,
    });
  },

  getFacility(id: string, includeInactive = false): Promise<FacilityItem> {
    return apiClient.get<FacilityItem>(`/api/facilities/${id}`, {
      query: includeInactive ? { includeInactive: true } : undefined,
    });
  },

  createFacility(payload: FacilityWritePayload): Promise<FacilityItem> {
    return apiClient.post<FacilityItem>('/api/facilities', payload);
  },

  updateFacility(id: string, payload: FacilityWritePayload): Promise<FacilityItem> {
    return apiClient.put<FacilityItem>(`/api/facilities/${id}`, payload);
  },

  deactivateFacility(id: string): Promise<FacilityItem> {
    return apiClient.post<FacilityItem>(`/api/facilities/${id}/deactivate`);
  },

  reactivateFacility(id: string): Promise<FacilityItem> {
    return apiClient.post<FacilityItem>(`/api/facilities/${id}/reactivate`);
  },

  deleteFacility(id: string): Promise<FacilityDeleteResult> {
    return apiClient.delete<FacilityDeleteResult>(`/api/facilities/${id}`);
  },

  // ── Coaches & Specializations ──
  getCoaches(includeInactive = false): Promise<SportCoachSummary[]> {
    return apiClient.get<SportCoachSummary[]>('/api/coaches', {
      query: includeInactive ? { includeInactive: true } : undefined,
    });
  },

  getCoachSports(
    coachId: string,
    includeInactive = false,
    signal?: AbortSignal,
  ): Promise<CoachSportAssignment> {
    return apiClient.get<CoachSportAssignment>(`/api/coaches/${coachId}/sports`, {
      query: includeInactive ? { includeInactive: true } : undefined,
      signal,
    });
  },

  checkCoachQualified(coachId: string, sportId: string): Promise<CoachQualification> {
    return apiClient.get<CoachQualification>(`/api/coaches/${coachId}/sports/${sportId}/qualified`);
  },

  replaceCoachSports(coachId: string, sportIds: string[]): Promise<CoachSportAssignment> {
    return apiClient.put<CoachSportAssignment>(`/api/coaches/${coachId}/sports`, { sportIds });
  },

  assignSportToCoach(coachId: string, sportId: string): Promise<CoachSportAssignment> {
    return apiClient.post<CoachSportAssignment>(`/api/coaches/${coachId}/sports/${sportId}`);
  },

  removeSportFromCoach(coachId: string, sportId: string): Promise<void> {
    return apiClient.delete<void>(`/api/coaches/${coachId}/sports/${sportId}`);
  },
};
