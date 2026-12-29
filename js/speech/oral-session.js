import { compareSentences } from './compare.js';

export const MAX_TRIES = 3;
const REPEAT_RATIO = 0.8;

function gradeOral(item, response) {
  if (item.type === 'listen') return { correct: response === item.answer, response, comparison: null };
  const comparison = compareSentences(item.sentence, response, { allowSlips: item.type === 'dictation' });
  const correct = item.type === 'dictation'
    ? comparison.ratio === 1 && comparison.extra === 0
    : comparison.ratio >= REPEAT_RATIO;
  return { correct, response, comparison };
}

export function createOralSession(oralItems) {
  let entries = oralItems.map((item) => ({ item, result: null, tries: 0 }));
  let index = 0;

  const isFinished = () => index >= entries.length;
  const maxTries = (item) => (item.type === 'repeat' ? MAX_TRIES : 1);
  const mistakes = () => entries.filter((entry) => entry.result && !entry.result.correct);

  return {
    isFinished,

    current() {
      if (isFinished()) return null;
      const { item, result } = entries[index];
      return { item, result, position: index + 1, total: entries.length };
    },

    answer(response) {
      if (isFinished()) return null;
      const entry = entries[index];
      const limit = maxTries(entry.item);
      if (entry.tries < limit) {
        entry.tries += 1;
        const graded = gradeOral(entry.item, response);
        const isBetter = !entry.result || graded.comparison?.ratio > entry.result.comparison?.ratio;
        entry.result = { ...(isBetter ? graded : entry.result), triesLeft: limit - entry.tries };
      }
      return entry.result;
    },

    next() {
      if (!isFinished() && entries[index].result) index += 1;
    },

    leaveOutSpeaking() {
      entries = entries.filter((entry, position) => position < index || entry.item.type !== 'repeat');
    },

    score() {
      return { correct: entries.filter((entry) => entry.result?.correct).length, total: entries.length };
    },

    mistakes: () => mistakes().map(({ item, result }) => ({ item, result })),

    retryMistakes: () => createOralSession(mistakes().map((entry) => entry.item)),
  };
}
