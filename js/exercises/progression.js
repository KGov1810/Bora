// Passing a round and finding the next lesson (see docs/specs/SPEC-exercises.md).
// Pure module: no DOM access.

import { PRACTICED_RATIO } from '../progress/summary.js';

/**
 * Whether a full round is passed: same threshold as a "practiced" lesson.
 *
 * @param {number} correct - Right answers.
 * @param {number} total - Exercises in the round.
 * @returns {boolean} True when the round counts as passed.
 */
export function isPassed(correct, total) {
  return total > 0 && correct / total >= PRACTICED_RATIO;
}

/**
 * The lesson that follows another in the learning path, across units.
 *
 * @param {{ levels: Array<{ units: Array<{ lessons: string[] }> }> }} path - The learning path.
 * @param {string} lessonId - The current lesson id.
 * @returns {string | null} The next lesson id, or null at the end of the path.
 */
export function nextLessonId(path, lessonId) {
  const ids = path.levels.flatMap((level) => level.units).flatMap((unit) => unit.lessons);
  const index = ids.indexOf(lessonId);
  return index === -1 ? null : (ids[index + 1] ?? null);
}
