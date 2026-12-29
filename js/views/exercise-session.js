import { h } from '../dom.js';
import { loadCourse, loadLesson } from '../content/load.js';
import { createSession } from '../exercises/session.js';
import { isPassed, nextLessonId } from '../exercises/progression.js';
import { isLikelyTypo } from '../exercises/typo.js';
import { shuffle } from '../exercises/shuffle.js';
import { renderContentError } from './lesson.js';
import { buildAttempt, makeId } from '../progress/record.js';
import { recorder } from '../progress/recorder.js';

export const CHECK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const CROSS_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

/** Builds an icon element from a trusted, hard-coded SVG string. */
export function icon(svg) {
  const template = document.createElement('template');
  template.innerHTML = svg;
  return template.content.firstElementChild;
}

/** Replaces {name} placeholders in a translated string. */
export function format(text, values) {
  return Object.entries(values).reduce((result, [name, value]) => result.replaceAll(`{${name}}`, String(value)), text);
}

/** The right answer as shown to the learner (true-false is translated). */
function displayedAnswer(exercise, expected, t) {
  if (exercise.type === 'true-false') return t(expected === 'true' ? 'exercises.true' : 'exercises.false');
  return expected;
}

/** The question as shown in the summary. */
function questionText(exercise) {
  if (exercise.type === 'true-false') return exercise.statement;
  if (exercise.type === 'fill-blank') return exercise.sentence;
  return exercise.prompt;
}

/** Header: back link, position and progress bar. */
export function sessionHeader(back, current, t) {
  const done = current.position - 1;
  return h(
    'div',
    { class: 'session-header' },
    h('a', { class: 'back-link', href: back.href }, back.label),
    h('span', { class: 'session-count' }, format(t('exercises.position'), { n: current.position, total: current.total })),
    h(
      'div',
      {
        class: 'progress-track',
        role: 'progressbar',
        'aria-label': t('exercises.progress'),
        'aria-valuemin': '0',
        'aria-valuemax': String(current.total),
        'aria-valuenow': String(done),
      },
      h('div', { class: 'progress-fill', style: `width: ${(done / current.total) * 100}%` }),
    ),
  );
}

/** Feedback panel shown after an answer. */
function feedbackPanel(exercise, result, isLast, t, onContinue) {
  const continueButton = h('button', { type: 'button', class: 'primary-button' }, t(isLast ? 'exercises.seeResult' : 'exercises.continue'));
  continueButton.addEventListener('click', onContinue);
  const panel = h(
    'div',
    { class: `feedback ${result.correct ? 'is-correct' : 'is-wrong'}`, role: 'status' },
    h(
      'p',
      { class: 'feedback-title' },
      icon(result.correct ? CHECK_ICON : CROSS_ICON),
      t(result.correct ? 'exercises.feedback.correct' : 'exercises.feedback.wrong'),
    ),
    result.correct ? null : h(
      'p',
      { class: 'feedback-expected' },
      format(t('exercises.feedback.expected'), { answer: displayedAnswer(exercise, result.expected, t) }),
    ),
    h('p', { class: 'feedback-explanation' }, exercise.explanation),
    exercise.translation ? h(
      'p',
      { class: 'feedback-translation' },
      h('span', { class: 'feedback-translation-label' }, t('exercises.feedback.translation')),
      exercise.translation,
    ) : null,
    continueButton,
  );
  return { panel, continueButton };
}

/** Multiple choice: shuffled options; tapping one answers. */
export function choiceBody(exercise, submit) {
  const order = shuffle(exercise.options.map((_, index) => index));
  const buttons = order.map((index) => {
    const button = h('button', { type: 'button', class: 'option-button', 'data-index': String(index) }, exercise.options[index]);
    button.addEventListener('click', () => submit(index, button));
    return button;
  });
  return {
    element: h('div', {}, h('h2', { class: 'exercise-prompt' }, exercise.prompt), h('div', { class: 'options' }, ...buttons)),
    lock(response) {
      buttons.forEach((button) => {
        button.disabled = true;
        const index = Number(button.dataset.index);
        if (index === exercise.answer) button.dataset.state = 'correct';
        else if (index === response) button.dataset.state = 'wrong';
      });
    },
  };
}

/** True or false: an English statement and two buttons. */
function trueFalseBody(exercise, submit, t) {
  const buttons = [true, false].map((value) => {
    const button = h('button', { type: 'button', class: 'option-button', 'data-value': String(value) }, t(value ? 'exercises.true' : 'exercises.false'));
    button.addEventListener('click', () => submit(value, button));
    return button;
  });
  return {
    element: h(
      'div',
      {},
      h('h2', { class: 'exercise-prompt' }, t('exercises.trueFalse.prompt')),
      h('p', { class: 'exercise-sentence', lang: 'en' }, exercise.statement),
      h('div', { class: 'options options-row' }, ...buttons),
    ),
    lock(response) {
      buttons.forEach((button) => {
        button.disabled = true;
        const value = button.dataset.value === 'true';
        if (value === exercise.answer) button.dataset.state = 'correct';
        else if (value === response) button.dataset.state = 'wrong';
      });
    },
  };
}

/** Fill in the blank: the sentence, an optional hint and a text field. */
function fillBlankBody(exercise, submit, t) {
  const [before, after] = exercise.sentence.split('___');
  const input = h('input', {
    type: 'text',
    id: 'fill-answer',
    class: 'answer-input',
    lang: 'en',
    autocomplete: 'off',
    autocapitalize: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'done',
    placeholder: t('exercises.answer.placeholder'),
  });
  const checkButton = h('button', { type: 'submit', class: 'primary-button', disabled: '' }, t('exercises.check'));
  input.addEventListener('input', () => {
    checkButton.disabled = input.value.trim() === '';
  });
  const typoNote = h('p', { class: 'typo-note', role: 'status' });
  let typoForgiven = false;
  const form = h(
    'form',
    { class: 'answer-form' },
    h('label', { for: 'fill-answer', class: 'visually-hidden' }, t('exercises.answer.label')),
    input,
    typoNote,
    checkButton,
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (input.value.trim() === '') return;
    if (!typoForgiven && isLikelyTypo(input.value, exercise)) {
      typoForgiven = true;
      typoNote.textContent = t('exercises.typo');
      input.focus();
      return;
    }
    submit(input.value);
  });

  // When the keyboard opens, iOS scrolls the field into view and can push the
  // instruction off screen. Once the keyboard is up, bring the instruction back
  // to the top: the whole exercise fits above the keyboard on an iPhone.
  const prompt = h('h2', { class: 'exercise-prompt' }, exercise.prompt);
  input.addEventListener('focus', () => {
    const showPrompt = () => prompt.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const viewport = window.visualViewport;
    if (viewport) viewport.addEventListener('resize', showPrompt, { once: true });
    setTimeout(showPrompt, 400); // fallback when no resize event fires
  });

  return {
    element: h(
      'div',
      {},
      prompt,
      h('p', { class: 'exercise-sentence', lang: 'en' }, before, h('span', { class: 'blank', 'aria-label': '___' }, '_____'), after),
      exercise.hint ? h('p', { class: 'exercise-hint' }, format(t('exercises.hint'), { hint: exercise.hint })) : null,
      form,
    ),
    lock() {
      input.disabled = true;
      typoNote.textContent = '';
      checkButton.hidden = true;
    },
  };
}

/** Reorder: shuffled word chips moved between the bank and the answer line. */
function reorderBody(exercise, submit, t) {
  // Chips are tracked by their position in `words`, since a word can appear twice.
  const placed = [];
  let bank = shuffle(exercise.words.map((_, index) => index));
  let locked = false;

  const answerLine = h('div', { class: 'reorder-answer', role: 'group', 'aria-label': t('exercises.reorder.answer') });
  const bankArea = h('div', { class: 'reorder-bank', role: 'group', 'aria-label': t('exercises.reorder.bank') });
  const checkButton = h('button', { type: 'button', class: 'primary-button', disabled: '' }, t('exercises.check'));

  const chip = (index, inAnswer) => {
    const button = h('button', { type: 'button', class: 'chip-button', lang: 'en' }, exercise.words[index]);
    button.disabled = locked;
    button.addEventListener('click', () => {
      if (inAnswer) {
        placed.splice(placed.indexOf(index), 1);
        bank = [...bank, index];
      } else {
        bank = bank.filter((item) => item !== index);
        placed.push(index);
      }
      draw();
    });
    return button;
  };

  const draw = () => {
    answerLine.replaceChildren(
      ...(placed.length > 0 ? placed.map((index) => chip(index, true)) : [h('span', { class: 'reorder-placeholder' }, t('exercises.reorder.empty'))]),
    );
    bankArea.replaceChildren(...bank.map((index) => chip(index, false)));
    checkButton.disabled = locked || bank.length > 0;
  };

  checkButton.addEventListener('click', () => submit(placed.map((index) => exercise.words[index])));
  draw();

  return {
    element: h('div', {}, h('h2', { class: 'exercise-prompt' }, exercise.prompt), answerLine, bankArea, checkButton),
    lock() {
      locked = true;
      checkButton.hidden = true;
      draw();
    },
  };
}

const BODIES = {
  choice: choiceBody,
  'true-false': trueFalseBody,
  'fill-blank': fillBlankBody,
  reorder: reorderBody,
};

/**
 * Renders the exercises of one lesson, one at a time, then the summary.
 *
 * @returns {Promise<void>}
 */
export async function renderExerciseSession(container, t, context) {
  container.replaceChildren(h('p', { class: 'loading' }, t('lessons.loading')));

  let lesson;
  try {
    lesson = await loadLesson(context.param);
  } catch (error) {
    if (context.isCurrent()) {
      const missing = /does not exist|Unknown lesson/.test(error.message);
      renderContentError(container, t, missing ? 'lessons.error.missing' : 'lessons.error.lesson', error);
    }
    return;
  }
  if (!context.isCurrent()) return;
  context.setTitle(lesson.title);

  let session = createSession(lesson.exercises);
  let sessionId = makeId(); // one id per round, to score rounds on the server
  let isFullRound = true; // false while redoing only the mistakes
  let passed = false; // a full round reached the passing score

  // The next lesson, if the course loads; never blocks the summary.
  let nextLesson = null;
  try {
    const course = await loadCourse();
    const nextId = nextLessonId(course.path, lesson.id);
    nextLesson = nextId ? course.lessons[nextId] : null;
  } catch {
    nextLesson = null;
  }
  if (!context.isCurrent()) return;

  const startFullRound = () => {
    session = createSession(lesson.exercises);
    sessionId = makeId();
    isFullRound = true;
    show();
  };

  /** The call to action after the exercises: next lesson, or the end of the path. */
  const nextLessonAction = (primary) => (nextLesson
    ? h(
      'a',
      { class: primary ? 'primary-button' : 'secondary-button', href: `#/lessons/${encodeURIComponent(nextLesson.id)}` },
      format(t('exercises.summary.next'), { title: nextLesson.title }),
    )
    : h('p', { class: 'summary-end' }, t('exercises.summary.end')));

  const showSummary = () => {
    const { correct, total } = session.score();
    const mistakes = session.mistakes();
    if (isFullRound && isPassed(correct, total)) passed = true;
    const celebrate = isFullRound && passed;

    const retryButton = mistakes.length > 0 ? h('button', { type: 'button', class: passed ? 'secondary-button' : 'primary-button' }, t('exercises.summary.retry')) : null;
    retryButton?.addEventListener('click', () => {
      session = session.retryMistakes();
      sessionId = makeId();
      isFullRound = false;
      show();
    });
    // Without a passing full round, she can always start the whole lesson again.
    const redoButton = passed ? null : h('button', { type: 'button', class: 'secondary-button' }, t('exercises.summary.redo'));
    redoButton?.addEventListener('click', startFullRound);

    const heading = celebrate
      ? [
        h('div', { class: 'success-badge' }, icon(CHECK_ICON)),
        h('p', { class: 'success-label' }, t('exercises.summary.badge')),
        h('h1', {}, t('exercises.summary.success')),
      ]
      : [h('h1', {}, t('exercises.summary.title'))];
    const message = celebrate
      ? (mistakes.length === 0 ? 'exercises.summary.perfect' : 'exercises.summary.passed')
      : (mistakes.length === 0 ? 'exercises.summary.perfect' : 'exercises.summary.review');

    container.replaceChildren(h(
      'div',
      { class: `summary${celebrate ? ' is-success' : ''}` },
      ...heading,
      h('p', { class: 'summary-score' }, format(t('exercises.summary.score'), { correct, total })),
      h('p', { class: 'intro' }, t(message)),
      mistakes.length === 0 ? null : h(
        'section',
        { class: 'summary-mistakes', 'aria-labelledby': 'mistakes-title' },
        h('h2', { id: 'mistakes-title' }, t('exercises.summary.mistakes')),
        h('ul', {}, ...mistakes.map(({ exercise, result }) => h(
          'li',
          {},
          h('span', { class: 'mistake-question', lang: exercise.type === 'true-false' || exercise.type === 'fill-blank' ? 'en' : 'pt-BR' }, questionText(exercise)),
          h('span', { class: 'mistake-answer' }, format(t('exercises.feedback.expected'), { answer: displayedAnswer(exercise, result.expected, t) })),
        ))),
      ),
      h(
        'div',
        { class: 'summary-actions' },
        passed ? nextLessonAction(true) : null,
        passed && lesson.oral ? h('a', { class: 'secondary-button', href: `#/speaking/${encodeURIComponent(lesson.id)}` }, t('exercises.summary.speaking')) : null,
        retryButton,
        redoButton,
        h('a', { class: 'secondary-button', href: `#/lessons/${encodeURIComponent(lesson.id)}` }, t('exercises.summary.backToLesson')),
      ),
    ));
    container.scrollTop = 0;
  };

  const showExercise = () => {
    const current = session.current();
    const { exercise } = current;
    const isLast = current.position === current.total;
    const area = h('div', { class: 'exercise' });

    const submit = (response) => {
      const result = session.answer(response);
      // Saved in the background: the exercise never waits for the network.
      recorder.record(buildAttempt({ lessonId: lesson.id, exercise, response, result, sessionId }));
      body.lock(response);
      const { panel, continueButton } = feedbackPanel(exercise, result, isLast, t, () => {
        session.next();
        show();
      });
      area.append(panel);
      panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      continueButton.focus({ preventScroll: true });
    };

    const makeBody = BODIES[exercise.type];
    const body = makeBody(exercise, submit, t);
    area.append(body.element);

    container.replaceChildren(h('div', { class: 'session' }, sessionHeader({ href: `#/lessons/${encodeURIComponent(lesson.id)}`, label: t('exercises.back') }, current, t), area));
    container.scrollTop = 0;
  };

  const show = () => (session.isFinished() ? showSummary() : showExercise());
  show();
}
