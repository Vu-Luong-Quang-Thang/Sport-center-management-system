import { apiClient } from '@/lib/apiClient';
import type {
  CatalogOptionsResponse,
  CoachFacilityAssignment,
  CoachQualification,
  CoachSportAssignment,
  FacilityDeleteResult,
  FacilityItem,
  FacilitySportsResponse,
  FacilityWritePayload,
  RoomDeleteResult,
  RoomItem,
  RoomWritePayload,
  SportCoachSummary,
  SportDeleteResult,
  SportItem,
  SportPricingResponse,
  SportWritePayload,
} from '../types/catalog';

export const catalogApi = {
  // ── Shared Catalog Options ──
  getCatalogOptions(): Promise<CatalogOptionsResponse> {
    return apiClient.get<CatalogOptionsResponse>('/api/catalog/options');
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

  // ── Facility Rooms ──
  getFacilityRooms(
    facilityId: string,
    options?: { sportId?: string; includeInactive?: boolean },
  ): Promise<RoomItem[]> {
    const query: Record<string, string | boolean> = {};
    if (options?.sportId) query.sportId = options.sportId;
    if (options?.includeInactive) query.includeInactive = true;
    return apiClient.get<RoomItem[]>(`/api/facilities/${facilityId}/rooms`, {
      query: Object.keys(query).length > 0 ? query : undefined,
    });
  },

  createFacilityRoom(facilityId: string, payload: RoomWritePayload): Promise<RoomItem> {
    return apiClient.post<RoomItem>(`/api/facilities/${facilityId}/rooms`, payload);
  },

  updateFacilityRoom(
    facilityId: string,
    roomId: string,
    payload: RoomWritePayload,
  ): Promise<RoomItem> {
    return apiClient.put<RoomItem>(`/api/facilities/${facilityId}/rooms/${roomId}`, payload);
  },

  deleteFacilityRoom(facilityId: string, roomId: string): Promise<RoomDeleteResult> {
    return apiClient.delete<RoomDeleteResult>(`/api/facilities/${facilityId}/rooms/${roomId}`);
  },

  // ── Facility Sports ──
  getFacilitySports(facilityId: string, includeInactive = false): Promise<FacilitySportsResponse> {
    return apiClient.get<FacilitySportsResponse>(`/api/facilities/${facilityId}/sports`, {
      query: includeInactive ? { includeInactive: true } : undefined,
    });
  },

  replaceFacilitySports(facilityId: string, sportIds: string[]): Promise<FacilitySportsResponse> {
    return apiClient.put<FacilitySportsResponse>(`/api/facilities/${facilityId}/sports`, {
      sportIds,
    });
  },

  // ── Facility Coaches Cascading Filter ──
  getFacilityCoaches(
    facilityId: string,
    options?: { sportId?: string; includeInactive?: boolean },
  ): Promise<SportCoachSummary[]> {
    const query: Record<string, string | boolean> = {};
    if (options?.sportId) query.sportId = options.sportId;
    if (options?.includeInactive) query.includeInactive = true;
    return apiClient.get<SportCoachSummary[]>(`/api/facilities/${facilityId}/coaches`, {
      query: Object.keys(query).length > 0 ? query : undefined,
    });
  },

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

  getSportCoaches(
    sportId: string,
    includeInactive = false,
    facilityId?: string,
  ): Promise<SportCoachSummary[]> {
    const query: Record<string, string | boolean> = {};
    if (includeInactive) query.includeInactive = true;
    if (facilityId) query.facilityId = facilityId;
    return apiClient.get<SportCoachSummary[]>(`/api/sports/${sportId}/coaches`, {
      query: Object.keys(query).length > 0 ? query : undefined,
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

  // ── Coaches & Specializations ──
  getCoaches(includeInactive = false, facilityId?: string): Promise<SportCoachSummary[]> {
    const query: Record<string, string | boolean> = {};
    if (includeInactive) query.includeInactive = true;
    if (facilityId) query.facilityId = facilityId;
    return apiClient.get<SportCoachSummary[]>('/api/coaches', {
      query: Object.keys(query).length > 0 ? query : undefined,
    });
  },

  assignCoachFacility(coachId: string, facilityId: string): Promise<CoachFacilityAssignment> {
    return apiClient.put<CoachFacilityAssignment>(`/api/coaches/${coachId}/facility`, {
      facilityId,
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
