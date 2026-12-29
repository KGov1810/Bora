const MAX_DURATION = 10000;
const PAUSE = 1500;
const END_GRACE = 500;

const STATUS_BY_ERROR = {
  'not-allowed': 'denied',
  'service-not-allowed': 'denied',
  'no-speech': 'silence',
  network: 'network',
  'audio-capture': 'unavailable',
};

export function createRecognizer({
  Recognition,
  setTimer = (run, delay) => setTimeout(run, delay),
  clearTimer = (id) => clearTimeout(id),
}) {
  let active = null;

  const listen = ({ onInterim = () => {}, isComplete = () => false } = {}) => {
    if (!Recognition) return Promise.resolve({ status: 'unavailable', transcript: '' });
    active?.cancel();

    return new Promise((resolve) => {
      const recognition = new Recognition();
      const timers = {};
      let transcript = '';
      let errorStatus = null;
      let settled = false;

      const setNamedTimer = (name, run, delay) => {
        if (timers[name]) clearTimer(timers[name]);
        timers[name] = setTimer(run, delay);
      };

      const settle = (result) => {
        if (settled) return;
        settled = true;
        Object.values(timers).forEach(clearTimer);
        if (active === controls) active = null;
        resolve(result);
      };

      const finish = () => {
        if (transcript) settle({ status: 'heard', transcript });
        else settle({ status: errorStatus ?? 'silence', transcript: '' });
      };

      const release = () => {
        try {
          recognition.abort();
        } catch (error) {
          console.error('Could not release the microphone:', error);
        }
      };

      const stop = () => {
        if (settled) return;
        setNamedTimer('grace', () => {
          release();
          finish();
        }, END_GRACE);
        recognition.stop();
      };

      const cancel = () => {
        settle({ status: 'interrupted', transcript: '' });
        release();
      };

      const controls = { stop, cancel };
      active = controls;

      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        if (settled) return;
        transcript = Array.from(event.results, (result) => result[0].transcript.trim()).join(' ').trim();
        onInterim(transcript);
        if (isComplete(transcript)) {
          finish();
          release();
          return;
        }
        setNamedTimer('pause', stop, PAUSE);
      };
      recognition.onerror = (event) => {
        errorStatus = STATUS_BY_ERROR[event.error] ?? 'interrupted';
      };
      recognition.onend = finish;

      try {
        recognition.start();
        setNamedTimer('limit', stop, MAX_DURATION);
      } catch (error) {
        console.error('Could not start speech recognition:', error);
        settle({ status: 'interrupted', transcript: '' });
      }
    });
  };

  return {
    supported: Boolean(Recognition),
    listen,
    stop: () => active?.stop(),
    cancel: () => active?.cancel(),
  };
}
