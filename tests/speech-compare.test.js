import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareSentences } from '../js/speech/compare.js';

const missed = (expected, received, options) => compareSentences(expected, received, options).words
  .filter((item) => !item.matched).map((item) => item.word);

test('ignores case, punctuation and curly apostrophes', () => {
  assert.deepEqual(compareSentences("She isn't here.", 'she isn’t HERE'), {
    words: [{ word: 'She', matched: true }, { word: "isn't", matched: true }, { word: 'here.', matched: true }],
    ratio: 1,
    extra: 0,
  });
});

for (const [expected, received] of [
  ["I'm tired.", 'I am tired'],
  ['I am tired.', "I'm tired"],
  ["They didn't call.", 'they did not call'],
  ["She won't go.", 'she will not go'],
  ["I can't sleep.", 'I cannot sleep'],
  ["It's going to rain.", "it's gonna rain"],
  ["What's this?", 'what is this'],
  ['I have twenty-three books.', 'I have 23 books'],
  ['Dinner is at nine.', 'dinner is at 9'],
  ["We met at nine o'clock.", 'we met at 9:00'],
  ['It costs forty dollars.', 'it costs $40'],
]) {
  test(`"${expected}" equals "${received}"`, () => {
    const result = compareSentences(expected, received);
    assert.equal(result.ratio, 1);
    assert.equal(result.extra, 0);
  });
}

test('a missing word does not shift the following ones', () => {
  assert.deepEqual(missed('He was watching the cameras', 'he watching the cameras'), ['was']);
});

test('an extra word is counted but does not shift the others', () => {
  const result = compareSentences('It was raining', 'it was really raining');
  assert.equal(result.ratio, 1);
  assert.equal(result.extra, 1);
});

test('a repeated word is matched only as often as it was said', () => {
  assert.deepEqual(missed('the cat and the dog', 'the cat and dog'), ['the']);
});

test('words in the wrong order are not all accepted', () => {
  assert.ok(compareSentences('the worst series', 'series the worst').ratio < 1);
});

test('nothing received matches nothing', () => {
  assert.equal(compareSentences('It was raining', '').ratio, 0);
});

test('a slipped key is accepted only when asked', () => {
  assert.deepEqual(missed('It was raining', 'it was rainimg'), ['raining']);
  assert.deepEqual(missed('It was raining', 'it was rainimg', { allowSlips: true }), []);
});
