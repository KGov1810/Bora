import { pickVoice } from './voices.js';

const AUDIO_ROOT = new URL('../../audio/', import.meta.url);
const VOICE_RATES = { normal: 0.95, slow: 0.5 };

export function audioUrl(lessonId, name, speed) {
  return new URL(`${lessonId}/${name}${speed === 'slow' ? '-slow' : ''}.mp3`, AUDIO_ROOT).href;
}

export function createPlayer({ text, urlFor, makeAudio, synth, makeUtterance, onChange, onError }) {
  let active = null;

  const release = () => {
    active?.stop();
    active = null;
  };

  const stop = () => {
    if (!active) return;
    release();
    onChange(null);
  };

  const finish = (playback) => {
    if (active !== playback) return;
    active = null;
    onChange(null);
  };

  const speakWithPhone = (playback, speed) => {
    const voice = synth ? pickVoice(synth.getVoices()) : null;
    if (!voice) {
      finish(playback);
      onError();
      return;
    }
    const utterance = makeUtterance(text);
    utterance.voice = voice;
    utterance.lang = 'en-US';
    utterance.rate = VOICE_RATES[speed];
    utterance.onend = () => finish(playback);
    utterance.onerror = () => finish(playback);
    playback.utterance = utterance;
    playback.stop = () => synth.cancel();
    synth.speak(utterance);
  };

  const play = (speed) => {
    release();
    const audio = makeAudio(urlFor(speed));
    const playback = { stop: () => audio.pause() };
    let failed = false;
    const fallBack = () => {
      if (failed || active !== playback) return;
      failed = true;
      speakWithPhone(playback, speed);
    };
    active = playback;
    audio.onended = () => finish(playback);
    audio.onerror = fallBack;
    onChange(speed);
    audio.play().catch(fallBack);
  };

  return { play, stop };
}
