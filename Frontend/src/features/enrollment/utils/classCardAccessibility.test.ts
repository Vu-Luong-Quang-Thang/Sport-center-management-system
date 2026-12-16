import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const currentDir = dirname(fileURLToPath(import.meta.url));
const classCardSource = readFileSync(resolve(currentDir, '../components/ClassCard.tsx'), 'utf8');

test('ClassCard article is not an interactive role="button" container', () => {
  const articleTags = classCardSource.match(/<article[\s\S]*?>/g) ?? [];
  assert.ok(articleTags.length > 0, 'Expected at least one <article> element in ClassCard');
  for (const tag of articleTags) {
    assert.equal(tag.includes('role='), false, `<article> must not have a role attribute: ${tag}`);
    assert.equal(tag.includes('tabIndex'), false, `<article> must not have tabIndex: ${tag}`);
    assert.equal(tag.includes('onClick'), false, `<article> must not have onClick: ${tag}`);
    assert.equal(tag.includes('onKeyDown'), false, `<article> must not have onKeyDown: ${tag}`);
  }
});

test('ClassCard renders a dedicated native <button type="button"> for selection before sibling book/cancel actions', () => {
  const selectButtonStart = classCardSource.indexOf('<button\n            type="button"\n            aria-pressed={selected}');
  const selectButtonEnd = classCardSource.indexOf('</button>', selectButtonStart);
  const actionsBlockStart = classCardSource.indexOf('{canBook ? (', selectButtonEnd);

  assert.ok(selectButtonStart > -1, 'Expected dedicated native <button type="button" aria-pressed={selected}>');
  assert.ok(selectButtonEnd > selectButtonStart, 'Expected select button to close cleanly');
  assert.ok(actionsBlockStart > selectButtonEnd, 'Expected book/cancel actions to be siblings outside the select button');

  const selectButtonMarkup = classCardSource.slice(selectButtonStart, selectButtonEnd);
  assert.equal(selectButtonMarkup.includes('<Button'), false, 'Select button must not nest <Button> controls');
  assert.equal(selectButtonMarkup.includes('onBook'), false, 'Select button must not contain onBook');
  assert.equal(selectButtonMarkup.includes('onCancel'), false, 'Select button must not contain onCancel');
});
