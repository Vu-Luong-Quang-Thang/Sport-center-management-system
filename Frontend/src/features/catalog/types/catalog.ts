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

export interface SportItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
  supportsPrivateClass: boolean;
  requiresPrivateClass: boolean;
}

export interface SportWritePayload {
  name: string;
  description: string | null;
  imageUrl: string | null;
  isActive?: boolean;
  supportsPrivateClass?: boolean;
  requiresPrivateClass?: boolean;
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

export interface RoomSportSummary {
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
  sportId: string | null;
  sportName: string | null;
  sports: RoomSportSummary[];
  isMultiPurpose: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface RoomWritePayload {
  name: string;
  maxCapacity: number;
  roomType?: string | null;
  sportId?: string | null;
  sportIds?: string[];
  isActive?: boolean;
}

export interface RoomDeleteResult {
  id: string;
  softDisabled: boolean;
}

export interface FacilitySportItem {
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
  sports: FacilitySportItem[];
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
  facilityId: string | null;
  facilityName: string | null;
}

export interface CoachSportAssignment {
  coachId: string;
  userId: string;
  coachName: string;
  coachActive: boolean;
  sports: SportItem[];
  facilityId: string | null;
  facilityName: string | null;
}

export interface CoachFacilityAssignment {
  coachId: string;
  userId: string;
  coachName: string;
  facilityId: string | null;
  facilityName: string | null;
  coachActive: boolean;
}

export interface CoachQualification {
  coachId: string;
  sportId: string;
  isQualified: boolean;
}
