import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRecognizer } from '../js/speech/recognizer.js';

const tick = () => new Promise((resolve) => setImmediate(resolve));

function setup() {
  const primes = [];
  const instances = [];
  const timers = new Map();
  let nextTimer = 1;
  class FakeRecognition {
    constructor() {
      this.calls = [];
      instances.push(this);
    }
    start() { this.calls.push('start'); }
    stop() { this.calls.push('stop'); }
    abort() { this.calls.push('abort'); }
    say(text) { this.onresult({ results: [[{ transcript: text }]] }); }
  }
  const recognizer = createRecognizer({
    Recognition: FakeRecognition,
    prime: () => new Promise((resolve) => primes.push(resolve)),
    setTimer: (run, delay) => {
      timers.set(nextTimer, { run, delay });
      return nextTimer++;
    },
    clearTimer: (id) => timers.delete(id),
  });
  const fire = (delay) => {
    const [id, timer] = [...timers].find(([, item]) => item.delay === delay);
    timers.delete(id);
    timer.run();
  };
  return { recognizer, instances, timers, fire, primes };
}

test('is not supported without the browser API', async () => {
  const recognizer = createRecognizer({ Recognition: undefined });
  assert.equal(recognizer.supported, false);
  assert.deepEqual(await recognizer.listen(), { status: 'unavailable', transcript: '' });
});

test('listens in American English and returns what was heard', async () => {
  const { recognizer, instances } = setup();
  const interim = [];
  const heard = recognizer.listen({ onInterim: (text) => interim.push(text) });
  assert.equal(instances[0].lang, 'en-US');
  instances[0].say('it was');
  instances[0].say('it was raining');
  instances[0].onend();
  assert.deepEqual(await heard, { status: 'heard', transcript: 'it was raining' });
  assert.deepEqual(interim, ['it was', 'it was raining']);
});

for (const [error, status] of [
  ['not-allowed', 'denied'],
  ['service-not-allowed', 'denied'],
  ['no-speech', 'silence'],
  ['network', 'network'],
  ['aborted', 'interrupted'],
  ['audio-capture', 'unavailable'],
]) {
  test(`error "${error}" gives "${status}"`, async () => {
    const { recognizer, instances } = setup();
    const heard = recognizer.listen();
    instances[0].onerror({ error });
    instances[0].onend();
    assert.deepEqual(await heard, { status, transcript: '' });
  });
}

test('an end without any text is a silence', async () => {
  const { recognizer, instances } = setup();
  const heard = recognizer.listen();
  instances[0].onend();
  assert.equal((await heard).status, 'silence');
});

test('stops after ten seconds, and releases the microphone if the browser never ends', async () => {
  const { recognizer, instances, fire, timers } = setup();
  const heard = recognizer.listen();
  fire(10000);
  assert.deepEqual(instances[0].calls, ['start', 'stop']);
  fire(500);
  assert.equal((await heard).status, 'silence');
  assert.equal(instances[0].calls.at(-1), 'abort');
  assert.equal(timers.size, 0);
});

test('answers after a pause, without cutting the recognition', async () => {
  const { recognizer, instances, fire, timers } = setup();
  const heard = recognizer.listen();
  instances[0].say('it was raining');
  fire(1500);
  assert.deepEqual(await heard, { status: 'heard', transcript: 'it was raining' });
  assert.deepEqual(instances[0].calls, ['start']);
  instances[0].onend();
  assert.equal(timers.size, 0);
});

test('answers at once when the whole sentence was heard, without cutting the recognition', async () => {
  const { recognizer, instances } = setup();
  const heard = recognizer.listen({ isComplete: (text) => text === 'it was raining' });
  instances[0].say('it was');
  instances[0].say('it was raining');
  assert.deepEqual(await heard, { status: 'heard', transcript: 'it was raining' });
  assert.deepEqual(instances[0].calls, ['start']);
});

test('releases the microphone three seconds after the answer if iOS never ends', async () => {
  const { recognizer, instances, fire, timers } = setup();
  const heard = recognizer.listen({ isComplete: () => true });
  instances[0].say('hello');
  await heard;
  fire(3000);
  assert.equal(instances[0].calls.at(-1), 'abort');
  assert.equal(timers.size, 0);
});

test('cancel releases a microphone still open after the answer', async () => {
  const { recognizer, instances } = setup();
  const heard = recognizer.listen({ isComplete: () => true });
  instances[0].say('hello');
  await heard;
  recognizer.cancel();
  assert.equal(instances[0].calls.at(-1), 'abort');
});

test('wakes the microphone before listening once the app was left', async () => {
  const { recognizer, instances, primes } = setup();
  const states = [];
  recognizer.leaveApp();
  const heard = recognizer.listen({ onListening: () => states.push('listening') });
  assert.equal(instances.length, 0);
  assert.deepEqual(states, []);
  primes[0]();
  await tick();
  assert.deepEqual(states, ['listening']);
  instances[0].say('hello');
  instances[0].onend();
  assert.equal((await heard).transcript, 'hello');
});

test('wakes the microphone after a session where nothing was heard', async () => {
  const { recognizer, instances, primes } = setup();
  const silent = recognizer.listen();
  instances[0].onend();
  await silent;
  recognizer.listen();
  assert.equal(primes.length, 1);
});

test('leaving the app ends the current session', async () => {
  const { recognizer, instances } = setup();
  const heard = recognizer.listen();
  recognizer.leaveApp();
  assert.equal((await heard).status, 'interrupted');
  assert.equal(instances[0].calls.at(-1), 'abort');
});

test('cancel while the microphone wakes never starts it', async () => {
  const { recognizer, instances, primes } = setup();
  recognizer.leaveApp();
  const heard = recognizer.listen();
  recognizer.cancel();
  primes[0]();
  await tick();
  assert.equal((await heard).status, 'interrupted');
  assert.equal(instances.length, 0);
});

test('stop keeps what was heard; cancel drops it', async () => {
  const first = setup();
  const kept = first.recognizer.listen();
  first.instances[0].say('hello');
  first.recognizer.stop();
  first.instances[0].onend();
  assert.equal((await kept).transcript, 'hello');

  const second = setup();
  const dropped = second.recognizer.listen();
  second.instances[0].say('hello');
  second.recognizer.cancel();
  assert.deepEqual(await dropped, { status: 'interrupted', transcript: '' });
  assert.equal(second.instances[0].calls.at(-1), 'abort');
});

test('a start that throws is reported as interrupted', async () => {
  const recognizer = createRecognizer({
    Recognition: class {
      start() { throw new Error('busy'); }
      abort() {}
    },
  });
  assert.equal((await recognizer.listen()).status, 'interrupted');
});
