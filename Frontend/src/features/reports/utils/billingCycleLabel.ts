export interface BillingCycleLabelSource {
  cycleKey: string;
  displayName: string;
}

export function resolveBillingCycleDisplayName(cycle: BillingCycleLabelSource): string {
  return cycle.displayName;
}

