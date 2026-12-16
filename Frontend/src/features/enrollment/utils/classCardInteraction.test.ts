import assert from 'node:assert/strict';
import test from 'node:test';
import {
  handleClassCardActionClick,
  handleClassCardKeyDown,
} from './classCardInteraction.ts';

test('pressing Enter on class card calls onSelect and prevents default', () => {
  const cardNode = { tag: 'ARTICLE' };
  const sampleClass = { id: 'class-1', className: 'Pilates Core' };
  let prevented = false;
  let selected: typeof sampleClass | null = null;

  handleClassCardKeyDown(
    {
      key: 'Enter',
      target: cardNode,
      currentTarget: cardNode,
      preventDefault: () => {
        prevented = true;
      },
    },
    sampleClass,
    (item) => {
      selected = item;
    },
  );

  assert.equal(prevented, true);
  assert.deepEqual(selected, sampleClass);
});

test('pressing Space on class card calls onSelect and prevents default', () => {
  const cardNode = { tag: 'ARTICLE' };
  const sampleClass = { id: 'class-2', className: 'Bơi Sải' };
  let prevented = false;
  let selected: typeof sampleClass | null = null;

  handleClassCardKeyDown(
    {
      key: ' ',
      target: cardNode,
      currentTarget: cardNode,
      preventDefault: () => {
        prevented = true;
      },
    },
    sampleClass,
    (item) => {
      selected = item;
    },
  );

  assert.equal(prevented, true);
  assert.deepEqual(selected, sampleClass);
});

test('pressing Enter or Space on inner book/cancel button does not trigger onSelect', () => {
  const cardNode = { tag: 'ARTICLE' };
  const buttonNode = { tag: 'BUTTON' };
  let prevented = false;
  let selectedCalls = 0;

  for (const key of ['Enter', ' ']) {
    handleClassCardKeyDown(
      {
        key,
        target: buttonNode,
        currentTarget: cardNode,
        preventDefault: () => {
          prevented = true;
        },
      },
      { id: 'class-3' },
      () => {
        selectedCalls += 1;
      },
    );
  }

  assert.equal(prevented, false);
  assert.equal(selectedCalls, 0);
});

test('clicking inner book/cancel action stops propagation so card onSelect is not triggered', () => {
  let propagated = true;
  let actionCalls = 0;
  let selectCalls = 0;

  const event = {
    stopPropagation: () => {
      propagated = false;
    },
  };

  handleClassCardActionClick(event, () => {
    actionCalls += 1;
  });
  if (propagated) {
    selectCalls += 1;
  }

  assert.equal(propagated, false);
  assert.equal(actionCalls, 1);
  assert.equal(selectCalls, 0);
});

