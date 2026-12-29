const MAX_DURATION = 10000;
const PAUSE = 1500;
const END_GRACE = 500;
const LINGER = 3000;

const STATUS_BY_ERROR = {
  'not-allowed': 'denied',
  'service-not-allowed': 'denied',
  'no-speech': 'silence',
  network: 'network',
  'audio-capture': 'unavailable',
};

export function createRecognizer({
  Recognition,
  prime = () => Promise.resolve(),
  setTimer = (run, delay) => setTimeout(run, delay),
  clearTimer = (id) => clearTimeout(id),
}) {
  let active = null;
  let needsPriming = false;

  const startSession = ({ onInterim, onListening, isComplete, resolve }) => {
    const timers = {};
    let recognition = null;
    let transcript = '';
    let errorStatus = null;
    let settled = false;
    let closed = false;

    const clearTimers = () => {
      Object.values(timers).forEach(clearTimer);
      Object.keys(timers).forEach((name) => delete timers[name]);
    };

    const setNamedTimer = (name, run, delay) => {
      if (timers[name]) clearTimer(timers[name]);
      timers[name] = setTimer(run, delay);
    };

    const close = () => {
      closed = true;
      clearTimers();
      if (active === controls) active = null;
    };

    const release = () => {
      if (closed) return;
      close();
      try {
        recognition?.abort();
      } catch (error) {
        console.error('Could not release the microphone:', error);
      }
    };

    const settle = (result) => {
      if (settled) return;
      settled = true;
      clearTimers();
      if (result.status === 'silence') needsPriming = true;
      resolve(result);
    };

    const finish = () => {
      if (transcript) settle({ status: 'heard', transcript });
      else settle({ status: errorStatus ?? 'silence', transcript: '' });
    };

    const answerAndLinger = () => {
      finish();
      setNamedTimer('linger', release, LINGER);
    };

    const stop = () => {
      if (settled || !recognition) return;
      if (transcript) {
        answerAndLinger();
        return;
      }
      setNamedTimer('grace', () => {
        finish();
        release();
      }, END_GRACE);
      recognition.stop();
    };

    const cancel = () => {
      settle({ status: 'interrupted', transcript: '' });
      release();
    };

    const start = () => {
      if (closed) return;
      recognition = new Recognition();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        if (settled) return;
        transcript = Array.from(event.results, (result) => result[0].transcript.trim()).join(' ').trim();
        onInterim(transcript);
        if (isComplete(transcript)) answerAndLinger();
        else setNamedTimer('pause', answerAndLinger, PAUSE);
      };
      recognition.onerror = (event) => {
        errorStatus = STATUS_BY_ERROR[event.error] ?? 'interrupted';
      };
      recognition.onend = () => {
        finish();
        close();
      };

      try {
        recognition.start();
        setNamedTimer('limit', stop, MAX_DURATION);
        onListening();
      } catch (error) {
        console.error('Could not start speech recognition:', error);
        cancel();
      }
    };

    const controls = { stop, cancel };
    active = controls;
    if (needsPriming) prime().then(start);
    else start();
  };

  const listen = ({ onInterim = () => {}, onListening = () => {}, isComplete = () => false } = {}) => {
    if (!Recognition) return Promise.resolve({ status: 'unavailable', transcript: '' });
    active?.cancel();
    return new Promise((resolve) => startSession({ onInterim, onListening, isComplete, resolve }));
  };

  return {
    supported: Boolean(Recognition),
    listen,
    stop: () => active?.stop(),
    cancel: () => active?.cancel(),
    leaveApp: () => {
      needsPriming = true;
      active?.cancel();
    },
  };
}
