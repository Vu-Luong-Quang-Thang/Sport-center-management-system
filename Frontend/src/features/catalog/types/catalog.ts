export interface SportItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
}

export interface SportWritePayload {
  name: string;
  description: string | null;
  imageUrl: string | null;
  isActive?: boolean;
}

export interface SportDeleteResult {
  id: string;
  softDisabled: boolean;
}

export interface SportPricingPackageItem {
  packageId: string;
  name: string;
  packageType: string;
  tagline: string | null;
  monthlyPrice: number | null;
  yearlyPrice: number | null;
  description: string | null;
}

export interface SportPricingResponse {
  sportId: string;
  sportName: string;
  packages: SportPricingPackageItem[];
}

export interface FacilityItem {
  id: string;
  name: string;
  address: string;
  hotline: string | null;
  imageUrl: string | null;
  isActive: boolean;
}

export interface FacilityWritePayload {
  name: string;
  address: string | null;
  hotline: string | null;
  imageUrl: string | null;
  isActive?: boolean;
}

export interface FacilityDeleteResult {
  id: string;
  softDisabled: boolean;
}

export interface SportCoachSummary {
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

export interface RoomSportItem {
  id: string;
  name: string;
  isActive: boolean;
}

export interface RoomItem {
  id: string;
  facilityId: string;
  facilityName: string;
  name: string;
  maxCapacity: number;
  roomType: string;
  isActive: boolean;
  sports: RoomSportItem[];
}

export interface RoomWritePayload {
  name: string;
  maxCapacity: number;
  roomType: string;
  isActive?: boolean;
  sportIds: string[];
}

export interface RoomDeleteResult {
  id: string;
  softDisabled: boolean;
}

export interface FacilitySportItem {
  sportId: string;
  name: string;
  description: string | null;
  sportActive: boolean;
  supportsPrivateClass: boolean;
  requiresPrivateClass: boolean;
  isAssigned: boolean;
}

export interface FacilitySportsResponse {
  facilityId: string;
  facilityName: string;
  sports: FacilitySportItem[];
}

export interface FacilityCoachSummary {
  coachId: string;
  userId: string;
  fullName: string;
  email: string | null;
  specialty: string | null;
  experienceYears: number | null;
  isActive: boolean;
  facilityId: string | null;
  facilityName: string | null;
  sportIds: string[];
}

export interface CoachSportAssignment {
  coachId: string;
  userId: string;
  coachName: string;
  coachActive: boolean;
  sports: SportItem[];
}

export interface CoachQualification {
  coachId: string;
  sportId: string;
  isQualified: boolean;
}
