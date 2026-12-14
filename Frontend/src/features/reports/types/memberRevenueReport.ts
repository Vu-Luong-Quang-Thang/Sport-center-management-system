export type ReportGroupBy = 'day' | 'week' | 'month';
export type ReportExportFormat = 'pdf' | 'xlsx';

export interface RevenueReportQuery {
  from?: string;
  to?: string;
  groupBy?: ReportGroupBy;
  paymentMethod?: string;
  packageId?: string;
  sportId?: string;
}

export interface MemberReportQuery {
  from?: string;
  to?: string;
  groupBy?: ReportGroupBy;
  expiringWithinDays?: number;
  packageId?: string;
  sportId?: string;
}

export interface RevenueReportFilters {
  paymentMethod: string | null;
  packageId: string | null;
  sportId: string | null;
}

export interface RevenueReportSummary {
  totalRevenue: number;
  previousPeriodRevenue: number;
  revenueGrowthPercent: number | null;
  completedInvoiceCount: number;
  averageInvoiceValue: number;
  pendingRevenue: number;
  pendingInvoiceCount: number;
  cancelledOrFailedInvoiceCount: number;
  distinctPayingMembers: number;
  totalDiscountGiven: number;
}

export interface RevenueTimelinePoint {
  periodKey: string;
  label: string;
  periodStart: string;
  periodEnd: string;
  revenue: number;
  invoiceCount: number;
}

export interface RevenueByPaymentMethodItem {
  paymentMethod: string;
  displayName: string;
  revenue: number;
  invoiceCount: number;
  sharePercent: number;
}

export interface RevenueByPackageItem {
  packageId: string | null;
  packageName: string;
  packageType: string;
  revenue: number;
  invoiceCount: number;
  subscriptionCount: number;
  sharePercent: number;
}

export interface RevenueBySportItem {
  sportId: string | null;
  sportName: string;
  allocatedRevenue: number;
  grossInvoiceRevenue: number;
  invoiceCount: number;
  sharePercent: number;
}

export interface BillingCycleBreakdownItem {
  cycleKey: string;
  displayName: string;
  subscriptionCount: number;
  distinctMembers: number;
  revenue: number;
  sharePercent: number;
}

export interface PlanChangesSummary {
  newSubscriptionsCount: number;
  renewalsCount: number;
  upgradesCount: number;
  upgradeRevenue: number;
}

export interface RevenueReportResponse {
  fromDate: string;
  toDate: string;
  groupBy: ReportGroupBy;
  generatedAtUtc: string;
  filters: RevenueReportFilters;
  summary: RevenueReportSummary;
  timeline: RevenueTimelinePoint[];
  byPaymentMethod: RevenueByPaymentMethodItem[];
  byPackage: RevenueByPackageItem[];
  bySport: RevenueBySportItem[];
  byBillingCycle?: BillingCycleBreakdownItem[];
  planChanges?: PlanChangesSummary;
}

export interface MemberReportFilters {
  packageId: string | null;
  sportId: string | null;
}

export interface MemberReportSummary {
  totalMembers: number;
  activeAccountMembers: number;
  inactiveAccountMembers: number;
  newMembersInPeriod: number;
  previousPeriodNewMembers: number;
  newMemberGrowthPercent: number | null;
  membersWithActiveSubscription: number;
  activeSubscriptionsCount: number;
  expiringSoonCount: number;
  expiredSubscriptionsCount: number;
  pendingSubscriptionsCount: number;
  suspendedSubscriptionsCount: number;
  cancelledSubscriptionsCount: number;
  newSubscriptionsInPeriod: number;
  renewalRatePercent: number;
}

export interface MemberGrowthPoint {
  periodKey: string;
  label: string;
  periodStart: string;
  periodEnd: string;
  newMembers: number;
  cumulativeMembers: number;
  newSubscriptions: number;
  completedSubscriptions: number;
}

export interface SubscriptionStatusBreakdownItem {
  status: string;
  displayName: string;
  count: number;
  sharePercent: number;
}

export interface MemberPackageBreakdownItem {
  packageId: string | null;
  packageName: string;
  packageType: string;
  activeSubscriptions: number;
  totalSubscriptionsInPeriod: number;
  activeMembers: number;
  sharePercent: number;
}

export interface ExpiringSubscriptionItem {
  subscriptionId: string;
  userId: string;
  memberName: string;
  memberCode: string | null;
  email: string | null;
  phoneNumber: string | null;
  packageId: string | null;
  packageName: string;
  endDate: string;
  daysRemaining: number;
  autoRenew: boolean;
}

export interface MemberReportResponse {
  fromDate: string;
  toDate: string;
  groupBy: ReportGroupBy;
  expiringWithinDays: number;
  generatedAtUtc: string;
  filters: MemberReportFilters;
  summary: MemberReportSummary;
  growthTimeline: MemberGrowthPoint[];
  subscriptionStatusBreakdown: SubscriptionStatusBreakdownItem[];
  byPackage: MemberPackageBreakdownItem[];
  expiringSoonSubscriptions: ExpiringSubscriptionItem[];
  byBillingCycle?: BillingCycleBreakdownItem[];
  planChanges?: PlanChangesSummary;
}

export interface ReportPackageOption {
  id: string;
  name: string;
  packageType: string;
  isActive: boolean;
}

export interface ReportSportOption {
  id: string;
  name: string;
  isActive: boolean;
}
