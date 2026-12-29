import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOralSession } from '../js/speech/oral-session.js';

const LISTEN = { id: 'o1', type: 'listen', sentence: 'It was raining.', translation: 'A', options: ['A', 'B', 'C'], answer: 0 };
const DICTATION = { id: 'o2', type: 'dictation', sentence: 'They were working.', translation: 'D' };
const REPEAT = { id: 'o3', type: 'repeat', sentence: 'We were having dinner here.', translation: 'E' };
const REPEAT_2 = { ...REPEAT, id: 'o4' };

test('listen: grades the chosen option', () => {
  assert.equal(createOralSession([LISTEN]).answer(0).correct, true);
  assert.equal(createOralSession([LISTEN]).answer(1).correct, false);
});

test('dictation: every word must be right, with one slip forgiven', () => {
  assert.equal(createOralSession([DICTATION]).answer('they were working').correct, true);
  assert.equal(createOralSession([DICTATION]).answer('they were workimg').correct, true);
  assert.equal(createOralSession([DICTATION]).answer('they was working').correct, false);
  assert.equal(createOralSession([DICTATION]).answer('they were working hard').correct, false);
});

test('listen and dictation keep the first answer', () => {
  const session = createOralSession([LISTEN]);
  session.answer(1);
  assert.equal(session.answer(0).correct, false);
});

test('repeat: 80% of the words is enough', () => {
  assert.equal(createOralSession([REPEAT]).answer('we were having dinner').correct, true);
  assert.equal(createOralSession([REPEAT]).answer('we having dinner').correct, false);
});

test('repeat: three tries, and the best one counts', () => {
  const session = createOralSession([REPEAT]);
  assert.equal(session.answer('we were').triesLeft, 2);
  assert.equal(session.answer('we were having dinner').correct, true);
  const last = session.answer('no');
  assert.equal(last.correct, true);
  assert.equal(last.response, 'we were having dinner');
  assert.equal(last.triesLeft, 0);
  assert.equal(session.answer('we were having dinner here').response, 'we were having dinner');
});

test('next waits for an answer', () => {
  const session = createOralSession([LISTEN, DICTATION]);
  session.next();
  assert.equal(session.current().item.id, 'o1');
  session.answer(0);
  session.next();
  assert.equal(session.current().item.id, 'o2');
});

test('leaving out speaking removes the remaining repeat items, even the current one', () => {
  const session = createOralSession([LISTEN, REPEAT, DICTATION, REPEAT_2]);
  session.answer(0);
  session.next();
  session.answer('we');
  session.leaveOutSpeaking();
  assert.equal(session.current().item.id, 'o2');
  assert.equal(session.current().total, 2);
  session.answer('they were working');
  session.next();
  assert.equal(session.isFinished(), true);
  assert.deepEqual(session.score(), { correct: 2, total: 2 });
});

test('leaving out speaking keeps the repeat items already done', () => {
  const session = createOralSession([REPEAT, REPEAT_2]);
  session.answer('we were having dinner here');
  session.next();
  session.leaveOutSpeaking();
  assert.equal(session.isFinished(), true);
  assert.deepEqual(session.score(), { correct: 1, total: 1 });
});

test('mistakes can be redone in a new session', () => {
  const session = createOralSession([LISTEN, DICTATION]);
  session.answer(1);
  session.next();
  session.answer('they were working');
  session.next();
  const retry = session.retryMistakes();
  assert.equal(retry.current().item.id, 'o1');
  assert.equal(retry.current().total, 1);
});
