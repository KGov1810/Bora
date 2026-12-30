// Runs the validators on the real content files, so every new lesson is checked
// automatically before it is pushed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { validateLesson, validatePath, findDraftLessons } from '../js/content/validate.js';
import { isLikelyTypo } from '../js/exercises/typo.js';

const CONTENT = new URL('../content/', import.meta.url).pathname;
const LESSONS_DIR = join(CONTENT, 'lessons');

/** Parses a JSON file, turning a syntax error into a readable message. */
function readJson(file, label) {
  try {
    return { value: JSON.parse(readFileSync(file, 'utf8')) };
  } catch (error) {
    return { error: `${label}: invalid JSON (${error.message})` };
  }
}

/** Loads every lesson file: parsed lessons by id, plus JSON errors. */
function loadLessons() {
  const lessons = {};
  const errors = [];
  const files = existsSync(LESSONS_DIR) ? readdirSync(LESSONS_DIR).filter((name) => name.endsWith('.json')) : [];
  for (const fileName of files) {
    const { value, error } = readJson(join(LESSONS_DIR, fileName), fileName);
    if (error) errors.push(error);
    else lessons[fileName.replace(/\.json$/, '')] = { fileName, lesson: value };
  }
  return { lessons, errors };
}

test('every lesson file is valid', () => {
  const { lessons, errors } = loadLessons();
  for (const { fileName, lesson } of Object.values(lessons)) {
    errors.push(...validateLesson(lesson, fileName));
  }
  assert.deepEqual(errors, []);
});

test('the learning path is valid', () => {
  const { value: path, error } = readJson(join(CONTENT, 'path.json'), 'path.json');
  assert.equal(error, undefined);
  const { lessons } = loadLessons();
  const levels = Object.fromEntries(Object.entries(lessons).map(([id, { lesson }]) => [id, { level: lesson.level }]));
  assert.deepEqual(validatePath(path, levels), []);
});

test('lists lessons that are not in the path yet (drafts)', (t) => {
  const { value: path } = readJson(join(CONTENT, 'path.json'), 'path.json');
  const { lessons } = loadLessons();
  const drafts = findDraftLessons(path, lessons);
  // Drafts are allowed: report them without failing.
  t.diagnostic(drafts.length === 0 ? 'no draft lessons' : `draft lessons: ${drafts.join(', ')}`);
});

test('every lesson translates its sentences and its English exercises', () => {
  const { lessons } = loadLessons();
  const missing = [];
  for (const { fileName, lesson } of Object.values(lessons)) {
    if (!lesson.text.translations) missing.push(`${fileName}: text.translations`);
    for (const exercise of lesson.exercises) {
      if (exercise.type !== 'choice' && !exercise.translation) missing.push(`${fileName}: ${exercise.id}.translation`);
    }
  }
  assert.deepEqual(missing, []);
});

test('no answer in the content is mistaken for a typo of another accepted form', () => {
  const { lessons } = loadLessons();
  for (const { lesson } of Object.values(lessons)) {
    for (const exercise of lesson.exercises.filter((item) => item.type === 'fill-blank' && item.hint)) {
      assert.equal(isLikelyTypo(exercise.hint, exercise), false, `${lesson.id}#${exercise.id}`);
    }
  }
});

test('every lesson has an oral block, optional for reviews, with 3 listen, 2 dictation and 3 repeat items', () => {
  const { lessons } = loadLessons();
  for (const { fileName, lesson } of Object.values(lessons)) {
    if (!lesson.oral && lesson.id.startsWith('a2-review-')) continue;
    const types = (lesson.oral ?? []).map((item) => item.type);
    assert.deepEqual(types, ['listen', 'listen', 'listen', 'dictation', 'dictation', 'repeat', 'repeat', 'repeat'], fileName);
  }
});

test('every lesson text and oral sentence has up-to-date audio', () => {
  const audio = new URL('../audio/', import.meta.url).pathname;
  const { value: manifest = {} } = readJson(join(audio, 'manifest.json'), 'manifest.json');
  const { lessons } = loadLessons();
  const problems = [];
  const check = (key, paragraphs) => {
    const hash = createHash('sha256').update(paragraphs.join('\n')).digest('hex').slice(0, 16);
    if (manifest[key] !== hash) problems.push(`${key}: run tools/generate-audio.py`);
    for (const suffix of ['', '-slow']) {
      if (!existsSync(join(audio, `${key}${suffix}.mp3`))) problems.push(`${key}${suffix}.mp3 is missing`);
    }
  };
  for (const { lesson } of Object.values(lessons)) {
    const plain = [lesson.text.title, ...lesson.text.paragraphs].map((text) => text.replace(/\[\[\s*(.*?)\s*\]\]/g, '$1'));
    check(`${lesson.id}/text`, plain);
    for (const item of lesson.oral ?? []) check(`${lesson.id}/${item.id}`, [item.sentence]);
  }
  assert.deepEqual(problems, []);
});
