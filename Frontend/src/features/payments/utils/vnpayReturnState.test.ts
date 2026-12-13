import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveVnPayReturnState } from './vnpayReturnState.ts';

test('keeps verifying state while loading even if URL has status=completed', () => {
  const result = resolveVnPayReturnState({
    loading: true,
    invoiceId: '11111111-1111-1111-1111-111111111111',
    invoiceStatus: null,
    statusParam: 'completed',
    errorCode: null,
    hasLoadError: false,
  });

  assert.equal(result.viewState, 'verifying');
  assert.equal(result.isVerifiedCompleted, false);
});

test('rejects spoofed URL status=completed when backend invoice is still pending', () => {
  const result = resolveVnPayReturnState({
    loading: false,
    invoiceId: '11111111-1111-1111-1111-111111111111',
    invoiceStatus: 'pending',
    statusParam: 'completed',
    errorCode: null,
    hasLoadError: false,
  });

  assert.equal(result.viewState, 'pending');
  assert.equal(result.isVerifiedCompleted, false);
  assert.equal(result.isSpoofedOrUnconfirmedCompletedParam, true);
});

test('rejects spoofed URL status=completed when invoiceId is missing', () => {
  const result = resolveVnPayReturnState({
    loading: false,
    invoiceId: null,
    invoiceStatus: null,
    statusParam: 'completed',
    errorCode: null,
    hasLoadError: false,
  });

  assert.equal(result.viewState, 'failed');
  assert.equal(result.isVerifiedCompleted, false);
  assert.equal(result.isSpoofedOrUnconfirmedCompletedParam, true);
});

test('rejects spoofed URL status=completed when backend invoice fetch fails', () => {
  const result = resolveVnPayReturnState({
    loading: false,
    invoiceId: '11111111-1111-1111-1111-111111111111',
    invoiceStatus: null,
    statusParam: 'completed',
    errorCode: null,
    hasLoadError: true,
  });

  assert.equal(result.viewState, 'failed');
  assert.equal(result.isVerifiedCompleted, false);
  assert.equal(result.isSpoofedOrUnconfirmedCompletedParam, true);
});

test('rejects spoofed URL status=completed when backend invoice is cancelled or failed', () => {
  for (const status of ['cancelled', 'failed']) {
    const result = resolveVnPayReturnState({
      loading: false,
      invoiceId: '11111111-1111-1111-1111-111111111111',
      invoiceStatus: status,
      statusParam: 'completed',
      errorCode: null,
      hasLoadError: false,
    });

    assert.equal(result.viewState, 'failed');
    assert.equal(result.isVerifiedCompleted, false);
    assert.equal(result.isSpoofedOrUnconfirmedCompletedParam, true);
  }
});

test('marks completed ONLY when backend invoice status is completed', () => {
  const result = resolveVnPayReturnState({
    loading: false,
    invoiceId: '11111111-1111-1111-1111-111111111111',
    invoiceStatus: 'Completed',
    statusParam: 'completed',
    errorCode: null,
    hasLoadError: false,
  });

  assert.equal(result.viewState, 'completed');
  assert.equal(result.isVerifiedCompleted, true);
  assert.equal(result.isSpoofedOrUnconfirmedCompletedParam, false);
});

test('marks completed from backend invoice even if URL omits status param', () => {
  const result = resolveVnPayReturnState({
    loading: false,
    invoiceId: '11111111-1111-1111-1111-111111111111',
    invoiceStatus: 'completed',
    statusParam: '',
    errorCode: null,
    hasLoadError: false,
  });

  assert.equal(result.viewState, 'completed');
  assert.equal(result.isVerifiedCompleted, true);
  assert.equal(result.isSpoofedOrUnconfirmedCompletedParam, false);
});
