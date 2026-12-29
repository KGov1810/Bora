import { h } from '../dom.js';
import { loadLesson } from '../content/load.js';
import { buildAttempt, makeId } from '../progress/record.js';
import { recorder } from '../progress/recorder.js';
import { oralLessonId } from '../progress/summary.js';
import { compareSentences } from '../speech/compare.js';
import { createOralSession } from '../speech/oral-session.js';
import { audioUrl } from '../speech/player.js';
import { createReadAloud } from '../speech/read-aloud.js';
import { createRecognizer } from '../speech/recognizer.js';
import { wakeMicrophone } from '../speech/wake-microphone.js';
import { CHECK_ICON, CROSS_ICON, choiceBody, format, icon, sessionHeader } from './exercise-session.js';
import { renderContentError } from './lesson.js';

const MIC_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a2.8 2.8 0 0 1 2.8 2.8v4.4a2.8 2.8 0 0 1-5.6 0V6.8A2.8 2.8 0 0 1 12 4z" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

const MAX_FAILURES = 2;

const recognizer = createRecognizer({
  Recognition: window.SpeechRecognition ?? window.webkitSpeechRecognition,
  prime: wakeMicrophone,
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') recognizer.leaveApp();
});

function wordList(comparison, labels) {
  return h('p', { class: 'word-list', lang: 'en' }, ...comparison.words.flatMap(({ word, matched }) => [
    h(
      'span',
      { class: `word ${matched ? 'is-matched' : 'is-missed'}` },
      word,
      h('span', { class: 'visually-hidden', lang: 'pt-BR' }, ` (${matched ? labels.matched : labels.missed}) `),
    ),
    ' ',
  ]));
}

function textForm(t, onSubmit) {
  const input = h('input', {
    type: 'text',
    id: 'oral-answer',
    class: 'answer-input',
    lang: 'en',
    autocomplete: 'off',
    autocapitalize: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'done',
    placeholder: t('exercises.answer.placeholder'),
  });
  const button = h('button', { type: 'submit', class: 'primary-button', disabled: '' }, t('exercises.check'));
  input.addEventListener('input', () => {
    button.disabled = input.value.trim() === '';
  });
  const form = h(
    'form',
    { class: 'answer-form' },
    h('label', { for: 'oral-answer', class: 'visually-hidden' }, t('exercises.answer.label')),
    input,
    button,
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (input.value.trim() !== '') onSubmit(input.value.trim());
  });
  return form;
}

function feedbackTitle(item, correct, t) {
  if (item.type === 'repeat') return t(correct ? 'speaking.repeat.correct' : 'speaking.repeat.wrong');
  return t(correct ? 'exercises.feedback.correct' : 'exercises.feedback.wrong');
}

function answerDetails(item, result, t) {
  if (item.type === 'listen') return [h('p', { class: 'feedback-sentence', lang: 'en' }, item.sentence)];
  const isRepeat = item.type === 'repeat';
  const labels = {
    matched: t(isRepeat ? 'speaking.words.recognized' : 'speaking.words.right'),
    missed: t(isRepeat ? 'speaking.words.missed' : 'speaking.words.wrong'),
  };
  const hasMissed = result.comparison.words.some((word) => !word.matched);
  return [
    wordList(result.comparison, labels),
    hasMissed ? h('p', { class: 'word-legend' }, h('span', { class: 'word is-missed', 'aria-hidden': 'true' }, 'abc'), ` = ${labels.missed}`) : null,
    result.correct && !hasMissed ? null : h('p', { class: 'feedback-explanation' }, format(t(isRepeat ? 'speaking.heard' : 'speaking.written'), { text: result.response })),
  ];
}

function feedbackPanel(item, result, isLast, t, onContinue) {
  const continueButton = h('button', { type: 'button', class: 'primary-button' }, t(isLast ? 'exercises.seeResult' : 'exercises.continue'));
  continueButton.addEventListener('click', onContinue);
  return h(
    'div',
    { class: `feedback ${result.correct ? 'is-correct' : 'is-wrong'}`, role: 'status' },
    h('p', { class: 'feedback-title' }, icon(result.correct ? CHECK_ICON : CROSS_ICON), feedbackTitle(item, result.correct, t)),
    ...answerDetails(item, result, t),
    h(
      'p',
      { class: 'feedback-translation' },
      h('span', { class: 'feedback-translation-label' }, t('exercises.feedback.translation')),
      item.translation,
    ),
    continueButton,
  );
}

function repeatControls(t, { stopSound, isComplete, onHeard, onLeaveOut }) {
  const status = h('p', { class: 'speak-status', role: 'status' });
  const button = h('button', { type: 'button', class: 'primary-button speak-button' });
  const privacy = h('p', { class: 'speak-privacy' }, t('speaking.privacy'));
  const area = h('div', { class: 'speak-area' }, button);
  const leaveOut = h('button', { type: 'button', class: 'secondary-button' }, t('speaking.leaveOut'));
  let listening = false;
  let tried = false;
  let failures = 0;

  const showButton = () => {
    const key = listening ? 'speaking.stop' : (tried && 'speaking.speakAgain') || 'speaking.speak';
    button.replaceChildren(icon(MIC_ICON), t(key));
    button.classList.toggle('is-listening', listening);
  };

  const showTries = (triesLeft) => {
    if (triesLeft === 0) area.replaceChildren();
    else status.textContent = format(t(triesLeft === 1 ? 'speaking.tries.one' : 'speaking.tries.many'), { n: triesLeft });
  };

  const submit = (text) => {
    tried = true;
    privacy.remove();
    leaveOut.remove();
    status.textContent = '';
    showTries(onHeard(text).triesLeft);
  };

  const useKeyboard = () => {
    privacy.remove();
    status.textContent = '';
    area.replaceChildren(
      h('p', { class: 'speak-status' }, t('speaking.keyboard')),
      textForm(t, submit),
    );
  };

  const offerKeyboard = () => {
    status.textContent = t('speaking.status.stuck');
    if (!area.querySelector('form')) area.append(textForm(t, submit));
  };

  const speak = async () => {
    stopSound();
    listening = true;
    showButton();
    status.textContent = t('speaking.preparing');
    const { status: outcome, transcript } = await recognizer.listen({
      onListening: () => {
        status.textContent = t('speaking.listening');
      },
      onInterim: (text) => {
        status.textContent = text;
      },
      isComplete,
    });
    listening = false;
    if (!button.isConnected) return;
    showButton();
    failures = outcome === 'silence' || outcome === 'interrupted' ? failures + 1 : 0;
    if (outcome === 'heard') {
      submit(transcript);
      showButton();
    } else if (outcome === 'denied' || outcome === 'unavailable') useKeyboard();
    else if (failures >= MAX_FAILURES) offerKeyboard();
    else status.textContent = t(`speaking.status.${outcome}`);
  };

  button.addEventListener('click', () => (listening ? recognizer.stop() : speak()));
  leaveOut.addEventListener('click', onLeaveOut);
  showButton();
  if (!recognizer.supported) useKeyboard();

  return h('div', { class: 'speak' }, area, status, privacy, leaveOut);
}

export async function renderSpeakingSession(container, t, context) {
  container.replaceChildren(h('p', { class: 'loading' }, t('lessons.loading')));

  let lesson;
  try {
    lesson = await loadLesson(context.param);
    if (!lesson.oral) throw new Error(`Lesson "${lesson.id}" does not exist in the oral tab`);
  } catch (error) {
    if (context.isCurrent()) {
      const missing = /does not exist|Unknown lesson/.test(error.message);
      renderContentError(container, t, missing ? 'speaking.missing' : 'lessons.error.lesson', error);
    }
    return undefined;
  }
  if (!context.isCurrent()) return undefined;
  context.setTitle(lesson.title);

  const back = { href: '#/speaking', label: t('speaking.back') };
  let session = createOralSession(lesson.oral);
  let sessionId = makeId();
  let stopItem = () => {};

  const recordAnswer = (item, result) => recorder.record(buildAttempt({
    lessonId: oralLessonId(lesson.id),
    exercise: item,
    response: result.response,
    result,
    sessionId,
  }));

  const showSummary = () => {
    const { correct, total } = session.score();
    const mistakes = session.mistakes();
    const retryButton = mistakes.length > 0 ? h('button', { type: 'button', class: 'primary-button' }, t('exercises.summary.retry')) : null;
    retryButton?.addEventListener('click', () => {
      session = session.retryMistakes();
      sessionId = makeId();
      show();
    });
    const message = (total === 0 && 'speaking.summary.none') || (mistakes.length > 0 ? 'speaking.summary.retry' : 'speaking.summary.good');

    container.replaceChildren(h(
      'div',
      { class: 'summary' },
      h('h1', {}, t('speaking.summary.title')),
      total > 0 ? h('p', { class: 'summary-score' }, format(t('exercises.summary.score'), { correct, total })) : null,
      h('p', { class: 'intro' }, t(message)),
      mistakes.length === 0 ? null : h(
        'section',
        { class: 'summary-mistakes', 'aria-labelledby': 'oral-mistakes-title' },
        h('h2', { id: 'oral-mistakes-title' }, t('exercises.summary.mistakes')),
        h('ul', {}, ...mistakes.map(({ item }) => h(
          'li',
          {},
          h('span', { lang: 'en' }, item.sentence),
          h('span', { class: 'mistake-answer' }, item.translation),
        ))),
      ),
      h('div', { class: 'summary-actions' }, retryButton, h('a', { class: 'secondary-button', href: back.href }, t('speaking.summary.back'))),
    ));
    container.scrollTop = 0;
  };

  const showItem = () => {
    const current = session.current();
    const { item } = current;
    const isLast = current.position === current.total;
    const readAloud = createReadAloud({
      text: item.sentence,
      urlFor: (speed) => audioUrl(lesson.id, item.id, speed),
      t,
      onPlay: () => recognizer.cancel(),
    });
    const feedback = h('div', { class: 'feedback-slot' });

    const showFeedback = (result) => {
      const panel = feedbackPanel(item, result, isLast, t, () => {
        if (item.type === 'repeat') recordAnswer(item, result);
        session.next();
        show();
      });
      feedback.replaceChildren(panel);
      panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    const submit = (response) => {
      const result = session.answer(response);
      if (item.type !== 'repeat') recordAnswer(item, result);
      showFeedback(result);
      return result;
    };

    const listenBody = () => {
      const body = choiceBody({ ...item, prompt: t('speaking.listen.prompt') }, (index) => {
        submit(index);
        body.lock(index);
      });
      body.element.querySelector('.exercise-prompt').after(readAloud.element);
      return body.element;
    };

    const dictationBody = () => {
      const form = textForm(t, (text) => {
        submit(text);
        form.remove();
      });
      return h('div', {}, h('h2', { class: 'exercise-prompt' }, t('speaking.dictation.prompt')), readAloud.element, form);
    };

    const repeatBody = () => h(
      'div',
      {},
      h('h2', { class: 'exercise-prompt' }, t('speaking.repeat.prompt')),
      h('p', { class: 'exercise-sentence', lang: 'en' }, item.sentence),
      readAloud.element,
      repeatControls(t, {
        stopSound: readAloud.stop,
        isComplete: (text) => compareSentences(item.sentence, text).ratio === 1,
        onHeard: submit,
        onLeaveOut: () => {
          session.leaveOutSpeaking();
          show();
        },
      }),
    );

    const bodies = { listen: listenBody, dictation: dictationBody, repeat: repeatBody };
    stopItem = () => {
      recognizer.cancel();
      readAloud.cleanup();
    };
    container.replaceChildren(h('div', { class: 'session' }, sessionHeader(back, current, t), h('div', { class: 'exercise' }, bodies[item.type](), feedback)));
    container.scrollTop = 0;
  };

  const show = () => {
    stopItem();
    stopItem = () => {};
    if (session.isFinished()) showSummary();
    else showItem();
  };

  show();
  return () => stopItem();
}
