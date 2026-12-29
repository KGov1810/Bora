import { h } from '../dom.js';
import { createPlayer } from './player.js';

const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
const STOP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/></svg>';

function icon(svg) {
  const template = document.createElement('template');
  template.innerHTML = svg;
  return template.content.firstElementChild;
}

export function createReadAloud({ text, urlFor, t, onPlay = () => {} }) {
  const playButton = h('button', { type: 'button', class: 'listen-button' });
  const slowButton = h('button', { type: 'button', class: 'slow-toggle' });
  const message = h('p', { class: 'listen-message', role: 'status' });
  const element = h('div', { class: 'listen-controls' }, playButton, slowButton, message);
  let playingSpeed = null;

  const showButton = (button, speed, label) => {
    const playing = playingSpeed === speed;
    button.replaceChildren(icon(playing ? STOP_ICON : PLAY_ICON), t(playing ? 'lesson.listen.stop' : label));
  };

  const showState = (speed) => {
    playingSpeed = speed;
    showButton(playButton, 'normal', 'lesson.listen.play');
    showButton(slowButton, 'slow', 'lesson.listen.slow');
  };

  const player = createPlayer({
    text,
    urlFor,
    makeAudio: (url) => new Audio(url),
    synth: window.speechSynthesis,
    makeUtterance: (words) => new SpeechSynthesisUtterance(words),
    onChange: showState,
    onError: () => {
      message.textContent = t('lesson.listen.error');
    },
  });

  const toggle = (speed) => {
    if (playingSpeed === speed) {
      player.stop();
      return;
    }
    message.textContent = '';
    onPlay();
    player.play(speed);
  };

  playButton.addEventListener('click', () => toggle('normal'));
  slowButton.addEventListener('click', () => toggle('slow'));
  window.speechSynthesis?.getVoices();
  showState(null);

  return { element, stop: player.stop, cleanup: player.stop };
}
