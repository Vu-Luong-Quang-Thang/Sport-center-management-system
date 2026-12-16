import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveBillingCycleDisplayName } from './billingCycleLabel.ts';

test('uses backend cycle.displayName for monthly_multi without overriding', () => {
  const label = resolveBillingCycleDisplayName({
    cycleKey: 'monthly_multi',
    displayName: 'Gói nhiều tháng (2–12 tháng)',
  });

  assert.equal(label, 'Gói nhiều tháng (2–12 tháng)');
});

test('preserves backend cycle.displayName for other billing cycles', () => {
  assert.equal(
    resolveBillingCycleDisplayName({
      cycleKey: 'monthly_1m',
      displayName: 'Gói 1 tháng',
    }),
    'Gói 1 tháng',
  );
  assert.equal(
    resolveBillingCycleDisplayName({
      cycleKey: 'yearly',
      displayName: 'Gói năm (12 tháng)',
    }),
    'Gói năm (12 tháng)',
  );
});

