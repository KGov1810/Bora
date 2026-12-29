import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audioUrl, createPlayer } from '../js/speech/player.js';

const tick = () => new Promise((resolve) => setImmediate(resolve));

function setup({ failure = null, voices = [{ name: 'Samantha', lang: 'en-US' }] } = {}) {
  const audios = [];
  const spoken = [];
  const states = [];
  const errors = [];
  let cancelled = 0;
  const player = createPlayer({
    text: 'It was raining.',
    urlFor: (speed) => `${speed}.mp3`,
    makeAudio: (url) => {
      const audio = {
        url,
        paused: false,
        play: () => (failure ? Promise.reject(failure) : Promise.resolve()),
        pause() { this.paused = true; },
      };
      audios.push(audio);
      return audio;
    },
    synth: {
      getVoices: () => voices,
      speak: (utterance) => spoken.push(utterance),
      cancel: () => { cancelled += 1; },
    },
    makeUtterance: (text) => ({ text }),
    onChange: (speed) => states.push(speed),
    onError: () => errors.push('error'),
  });
  return { player, audios, spoken, states, errors, cancelled: () => cancelled };
}

test('audioUrl follows the audio folder layout', () => {
  assert.match(audioUrl('a2-x', 'o1', 'normal'), /\/audio\/a2-x\/o1\.mp3$/);
  assert.match(audioUrl('a2-x', 'text', 'slow'), /\/audio\/a2-x\/text-slow\.mp3$/);
});

test('plays the recorded audio, not the phone voice', async () => {
  const { player, audios, spoken, states } = setup();
  player.play('slow');
  await tick();
  assert.equal(audios[0].url, 'slow.mp3');
  assert.equal(spoken.length, 0);
  audios[0].onended();
  assert.deepEqual(states, ['slow', null]);
});

test('uses the phone voice when the audio cannot be played', async () => {
  const { player, spoken, states } = setup({ failure: Object.assign(new Error('offline'), { name: 'NotSupportedError' }) });
  player.play('slow');
  await tick();
  assert.equal(spoken[0].text, 'It was raining.');
  assert.ok(spoken[0].rate < 0.95);
  spoken[0].onend();
  assert.deepEqual(states, ['slow', null]);
});

test('reports an error when neither the audio nor a voice is available', async () => {
  const { player, states, errors } = setup({ failure: new Error('offline'), voices: [] });
  player.play('normal');
  await tick();
  assert.deepEqual(errors, ['error']);
  assert.equal(states.at(-1), null);
});

test('stopping while the audio loads does not start the phone voice', async () => {
  const { player, audios, spoken } = setup({ failure: Object.assign(new Error('stopped'), { name: 'AbortError' }) });
  player.play('normal');
  player.stop();
  await tick();
  assert.equal(audios[0].paused, true);
  assert.equal(spoken.length, 0);
});

test('changing speed stops the first audio, whose end is then ignored', async () => {
  const { player, audios, states } = setup();
  player.play('normal');
  player.play('slow');
  await tick();
  assert.equal(audios[0].paused, true);
  audios[0].onended();
  assert.equal(states.at(-1), 'slow');
});

test('an audio error after the start falls back only once', async () => {
  const { player, audios, spoken } = setup({ failure: new Error('offline') });
  player.play('normal');
  audios[0].onerror();
  await tick();
  assert.equal(spoken.length, 1);
});
