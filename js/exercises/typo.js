import { normalizeAnswer } from '../content/validate.js';

const MIN_LENGTH = 4;
const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const VOWELS = 'aeiou';
const VERB_ENDINGS = 'sdrn';

function keyPosition(character) {
  const row = KEY_ROWS.findIndex((keys) => keys.includes(character));
  return row === -1 ? null : { row, column: KEY_ROWS[row].indexOf(character) + row * 0.5 };
}

function areNeighborKeys(a, b) {
  const first = keyPosition(a);
  const second = keyPosition(b);
  return Boolean(first && second)
    && Math.abs(first.row - second.row) <= 1
    && Math.abs(first.column - second.column) <= 1;
}

function isSlippedKey(typed, expected, index) {
  if (typed.slice(index + 1) !== expected.slice(index + 1)) return false;
  const wrong = typed[index];
  const right = expected[index];
  if (VOWELS.includes(wrong) && VOWELS.includes(right)) return false;
  if (index === expected.length - 1 && VERB_ENDINGS.includes(wrong) && VERB_ENDINGS.includes(right)) return false;
  return areNeighborKeys(wrong, right);
}

function isSwappedPair(typed, expected, index) {
  return typed[index] === expected[index + 1]
    && typed[index + 1] === expected[index]
    && typed.slice(index + 2) === expected.slice(index + 2);
}

function isOneSlipAway(typed, expected) {
  if (typed.length !== expected.length || expected.length < MIN_LENGTH) return false;
  const index = [...expected].findIndex((character, position) => character !== typed[position]);
  return index !== -1 && (isSlippedKey(typed, expected, index) || isSwappedPair(typed, expected, index));
}

export function isLikelyTypo(typed, exercise) {
  if (exercise.type !== 'fill-blank') return false;
  const answer = normalizeAnswer(typed);
  if (exercise.hint && normalizeAnswer(exercise.hint) === answer) return false;
  return exercise.answers.some((accepted) => isOneSlipAway(answer, normalizeAnswer(accepted)));
}
