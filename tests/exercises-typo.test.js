import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLikelyTypo } from '../js/exercises/typo.js';

const fill = (answers, hint) => ({ type: 'fill-blank', answers, hint });

for (const [typed, expected] of [
  ['wilk', 'will'],
  ["won'y", "won't"],
  ['wnet', 'went'],
  ['finishrs', 'finishes'],
  ['was watchinh', 'was watching'],
]) {
  test(`"${typed}" for "${expected}" is a typo`, () => {
    assert.equal(isLikelyTypo(typed, fill([expected])), true);
  });
}

for (const [typed, expected, hint] of [
  ['will', 'will'],
  ['goes', 'went', 'go'],
  ['live', 'lives', 'live'],
  ['worked', 'works', 'work'],
  ['lived', 'lives', 'live'],
  ['write', 'wrote', 'write'],
  ['come', 'came', 'come'],
  ['stoped', 'stopped', 'stop'],
  ['watching', 'was watching', 'watch'],
  ['is', 'are'],
  ['has', 'had'],
  ['', 'will'],
]) {
  test(`"${typed}" for "${expected}" is not a typo`, () => {
    assert.equal(isLikelyTypo(typed, fill([expected], hint)), false);
  });
}

test('only fill-blank exercises can have typos', () => {
  assert.equal(isLikelyTypo('wilk', { type: 'choice', options: ['will'], answer: 0 }), false);
});
