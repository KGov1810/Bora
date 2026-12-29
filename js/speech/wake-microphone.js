import { pickVoice } from './voices.js';

const MAX_WAIT = 1500;
const PRIMER_VOLUME = 0.01;

export function wakeMicrophone(synth = window.speechSynthesis) {
  if (!synth) return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      synth.cancel();
      finish();
    }, MAX_WAIT);
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance('ok');
    utterance.voice = pickVoice(synth.getVoices());
    utterance.lang = 'en-US';
    utterance.volume = PRIMER_VOLUME;
    utterance.onend = finish;
    utterance.onerror = finish;
    synth.speak(utterance);
  });
}
