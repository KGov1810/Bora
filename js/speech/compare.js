import { isKeySlip } from '../exercises/typo.js';

const UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

const FULL_FORMS = {
  "won't": 'will not',
  "can't": 'can not',
  cannot: 'can not',
  "let's": 'let us',
  gonna: 'going to',
  wanna: 'want to',
  ok: 'okay',
};
const SUBJECTS_BEFORE_IS = new Set(['he', 'she', 'it', 'that', 'there', 'here', 'what', 'where', 'who', 'how', 'when']);
const ENDINGS = [["n't", ' not'], ["'m", ' am'], ["'re", ' are'], ["'ve", ' have'], ["'ll", ' will'], ["'d", ' would']];

function numberInWords(digits) {
  const number = Number(digits);
  if (number >= 100) return digits;
  if (number < 20) return UNITS[number];
  const unit = number % 10;
  return unit === 0 ? TENS[Math.floor(number / 10)] : `${TENS[Math.floor(number / 10)]} ${UNITS[unit]}`;
}

function fullForm(word) {
  if (Object.hasOwn(FULL_FORMS, word)) return FULL_FORMS[word];
  if (/^\d+$/.test(word)) return numberInWords(word);
  if (word.endsWith("'s") && SUBJECTS_BEFORE_IS.has(word.slice(0, -2))) return `${word.slice(0, -2)} is`;
  const ending = ENDINGS.find(([short]) => word.endsWith(short) && word.length > short.length);
  return ending ? word.slice(0, -ending[0].length) + ending[1] : word;
}

function toPieces(token) {
  return token
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/^\$(\d+)/, '$1 dollars')
    .replace(/^(\d{1,2}):00/, "$1 o'clock")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .split(' ')
    .map((word) => word.replace(/^'+|'+$/g, ''))
    .filter(Boolean)
    .flatMap((word) => fullForm(word).split(' '));
}

function matchedPositions(expected, received, isSame) {
  const lengths = Array.from({ length: expected.length + 1 }, () => new Array(received.length + 1).fill(0));
  for (let i = expected.length - 1; i >= 0; i -= 1) {
    for (let j = received.length - 1; j >= 0; j -= 1) {
      lengths[i][j] = isSame(expected[i], received[j])
        ? lengths[i + 1][j + 1] + 1
        : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  const positions = new Set();
  let i = 0;
  let j = 0;
  while (i < expected.length && j < received.length) {
    if (isSame(expected[i], received[j])) {
      positions.add(i);
      i += 1;
      j += 1;
    } else if (lengths[i + 1][j] >= lengths[i][j + 1]) i += 1;
    else j += 1;
  }
  return positions;
}

export function compareSentences(expected, received, { allowSlips = false } = {}) {
  const tokens = expected.split(/\s+/).filter(Boolean).map((word) => ({ word, pieces: toPieces(word) }));
  const receivedPieces = received.split(/\s+/).flatMap(toPieces);
  const isSame = (a, b) => a === b || (allowSlips && isKeySlip(b, a));
  const positions = matchedPositions(tokens.flatMap((token) => token.pieces), receivedPieces, isSame);

  let start = 0;
  const words = tokens.map(({ word, pieces }) => {
    const first = start;
    start += pieces.length;
    return { word, matched: pieces.every((_, index) => positions.has(first + index)) };
  });
  return {
    words,
    ratio: words.length === 0 ? 0 : words.filter((item) => item.matched).length / words.length,
    extra: receivedPieces.length - positions.size,
  };
}
