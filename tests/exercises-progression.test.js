import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPassed, nextLessonId } from '../js/exercises/progression.js';

const PATH = {
  levels: [
    { level: 'A2', units: [{ id: 'u1', lessons: ['one', 'two'] }, { id: 'u2', lessons: ['three'] }] },
  ],
};

test('a round passes at 75% right', () => {
  assert.equal(isPassed(7, 9), true);
});

test('a round fails just under 75% right', () => {
  assert.equal(isPassed(6, 9), false);
});

test('a perfect round passes', () => {
  assert.equal(isPassed(9, 9), true);
});

test('an empty round never passes', () => {
  assert.equal(isPassed(0, 0), false);
});

test('the next lesson follows in the same unit', () => {
  assert.equal(nextLessonId(PATH, 'one'), 'two');
});

test('the next lesson continues into the next unit', () => {
  assert.equal(nextLessonId(PATH, 'two'), 'three');
});

test('the last lesson has no next lesson', () => {
  assert.equal(nextLessonId(PATH, 'three'), null);
});

test('an unknown lesson has no next lesson', () => {
  assert.equal(nextLessonId(PATH, 'nope'), null);
});
