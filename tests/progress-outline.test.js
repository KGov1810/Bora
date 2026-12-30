import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOutline } from '../js/progress/outline.js';

const COURSE = {
  path: { levels: [{ level: 'A2', units: [
    { id: 'u1', title: 'Um', lessons: ['a', 'b'] },
    { id: 'u2', title: 'Dois', lessons: ['c', 'd'] },
    { id: 'u3', title: 'Três', lessons: ['e'] },
  ] }] },
  lessons: Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((id) => [id, { id, oral: id === 'e' ? undefined : [] }])),
};
const unitsOf = (outline) => outline.levels[0].units;

test('the next lesson is the first one not done, and its unit is the current one', () => {
  const outline = buildOutline(COURSE, new Set(['a', 'b', 'c', 'e']));
  assert.equal(outline.next.lesson.id, 'd');
  assert.deepEqual(unitsOf(outline).map((unit) => unit.isCurrent), [false, true, false]);
  assert.deepEqual(unitsOf(outline).map((unit) => unit.doneCount), [2, 1, 1]);
});

test('without progress, the first unit is the current one', () => {
  const outline = buildOutline(COURSE, new Set());
  assert.equal(outline.next.lesson.id, 'a');
  assert.equal(unitsOf(outline)[0].isCurrent, true);
});

test('when everything is done, there is no next lesson and no current unit', () => {
  const outline = buildOutline(COURSE, new Set(['a', 'b', 'c', 'd', 'e']));
  assert.equal(outline.next, null);
  assert.ok(unitsOf(outline).every((unit) => !unit.isCurrent));
});

test('lessons left out keep the numbers of the others, and empty units disappear', () => {
  const outline = buildOutline(COURSE, new Set(), (lesson) => lesson.id !== 'a' && Boolean(lesson.oral));
  assert.deepEqual(unitsOf(outline).map((unit) => unit.id), ['u1', 'u2']);
  assert.deepEqual(unitsOf(outline)[0].lessons.map((item) => item.position), [2]);
});
