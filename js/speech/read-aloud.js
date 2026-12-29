// "Ouvir" controls: read a text aloud with speechSynthesis (see docs/specs/SPEC-lessons.md).

import { h } from '../dom.js';
import { pickVoice } from './voices.js';

const NORMAL_RATE = 0.95;
const SLOW_RATE = 0.5;

const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
const STOP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/></svg>';

/** Builds an icon element from a trusted, hard-coded SVG string. */
function icon(svg) {
  const template = document.createElement('template');
  template.innerHTML = svg;
  return template.content.firstElementChild;
}

/**
 * Creates the "Ouvir" and "Mais devagar" buttons for a text: each one reads it at its own speed.
 * The controls stay hidden until a suitable voice is found, and stay hidden
 * for good when the device has none.
 *
 * @param {string} text - The English text to read.
 * @param {(key: string) => string} t - The translation function.
 * @param {() => void} [onPlay] - Called just before the text is read.
 * @returns {{ element: HTMLElement, stop: () => void, cleanup: () => void }} The controls.
 */
export function createReadAloud(text, t, onPlay = () => {}) {
  const playButton = h('button', { type: 'button', class: 'listen-button' });
  const slowButton = h('button', { type: 'button', class: 'slow-toggle' });
  const element = h('div', { class: 'listen-controls', hidden: '' }, playButton, slowButton);

  if (!('speechSynthesis' in window)) return { element, stop: () => {}, cleanup: () => {} };
  const synth = window.speechSynthesis;

  let voice = null;
  let current = null;
  let speed = null;

  const showButton = (button, buttonSpeed, label) => {
    const playing = speed === buttonSpeed;
    button.replaceChildren(icon(playing ? STOP_ICON : PLAY_ICON), t(playing ? 'lesson.listen.stop' : label));
  };

  const showState = () => {
    showButton(playButton, 'normal', 'lesson.listen.play');
    showButton(slowButton, 'slow', 'lesson.listen.slow');
  };

  const stop = () => {
    speed = null;
    synth.cancel();
    showState();
  };

  const play = (newSpeed) => {
    onPlay();
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = 'en-US';
    utterance.rate = newSpeed === 'slow' ? SLOW_RATE : NORMAL_RATE;
    current = utterance;
    const finish = () => {
      if (current !== utterance) return;
      speed = null;
      showState();
    };
    utterance.onend = finish;
    utterance.onerror = (event) => {
      if (event.error !== 'canceled' && event.error !== 'interrupted') console.error('Speech error:', event.error);
      finish();
    };
    speed = newSpeed;
    showState();
    synth.speak(utterance);
  };

  playButton.addEventListener('click', () => (speed === 'normal' ? stop() : play('normal')));
  slowButton.addEventListener('click', () => (speed === 'slow' ? stop() : play('slow')));

  // The voice list can be empty at first; it fills when "voiceschanged" fires.
  const findVoice = () => {
    if (voice) return;
    voice = pickVoice(synth.getVoices());
    if (voice) element.hidden = false;
  };
  synth.addEventListener('voiceschanged', findVoice);
  findVoice();
  showState();

  return {
    element,
    stop: () => {
      if (speed) stop();
    },
    cleanup: () => {
      synth.removeEventListener('voiceschanged', findVoice);
      if (speed) synth.cancel();
    },
  };
}
