import { h } from '../dom.js';
import { loadLesson, ContentError } from '../content/load.js';
import { splitGlossaryMarks, splitSentences } from '../content/text.js';
import { audioUrl } from '../speech/player.js';
import { createReadAloud } from '../speech/read-aloud.js';

/**
 * Shows a pt-BR message with a link back to the list, and logs the details.
 *
 * @param {HTMLElement} container - The view container.
 * @param {(key: string) => string} t - The translation function.
 * @param {string} messageKey - The message to show.
 * @param {unknown} error - The underlying error, written to the console.
 */
export function renderContentError(container, t, messageKey, error) {
  console.error(error, error?.details ?? '');
  container.replaceChildren(h(
    'div',
    { class: 'page' },
    h('a', { class: 'back-link', href: '#/lessons' }, t('lessons.back')),
    h('h1', {}, t('lessons.error.title')),
    h('p', { class: 'empty-state' }, t(messageKey)),
  ));
}

function textParts(text) {
  return splitGlossaryMarks(text).map((segment) => (
    'term' in segment
      ? h('button', { type: 'button', class: 'term', 'data-key': segment.key, 'aria-expanded': 'false' }, segment.term)
      : segment.text
  ));
}

function paragraph(text, translations) {
  if (!translations) return h('p', { lang: 'en' }, ...textParts(text));
  const sentences = splitSentences(text).flatMap((sentence, index) => [
    h('span', { class: 'sentence', 'data-translation': translations[index] }, ...textParts(sentence)),
    ' ',
  ]);
  return h('p', { lang: 'en' }, ...sentences);
}

/** Builds the grammar section: title, explanation and translated examples. */
function grammarSection(grammar, t) {
  return h(
    'section',
    { class: 'lesson-section', 'aria-labelledby': 'grammar-title' },
    h('h2', { id: 'grammar-title' }, t('lesson.grammar')),
    h('h3', {}, grammar.title),
    ...grammar.explanation.map((text) => h('p', {}, text)),
    h('ul', { class: 'examples' }, ...grammar.examples.map((example) => h(
      'li',
      {},
      h('span', { class: 'example-en', lang: 'en' }, example.en),
      h('span', { class: 'example-pt' }, example.pt),
    ))),
  );
}

/** Builds the vocabulary list from the glossary. */
function vocabularySection(glossary, t) {
  return h(
    'section',
    { class: 'lesson-section', 'aria-labelledby': 'vocabulary-title' },
    h('h2', { id: 'vocabulary-title' }, t('lesson.vocabulary')),
    h('dl', { class: 'vocabulary' }, ...Object.entries(glossary).flatMap(([key, entry]) => [
      h('dt', { lang: 'en' }, key),
      h('dd', {}, entry.pt, entry.note ? h('span', { class: 'vocabulary-note' }, entry.note) : null),
    ])),
  );
}

/** Builds the glossary card, hidden until a term is tapped. */
function glossaryCard(t) {
  return h(
    'aside',
    { class: 'glossary-card', hidden: '', 'aria-live': 'polite' },
    h('div', { class: 'glossary-card-text' },
      h('span', { class: 'glossary-term', lang: 'en' }),
      h('span', { class: 'glossary-pt' }),
      h('span', { class: 'glossary-note' })),
    h('button', { type: 'button', class: 'glossary-close', 'aria-label': t('lesson.glossary.close') }, '×'),
  );
}

function wireTranslations(container, glossary) {
  const card = container.querySelector('.glossary-card');
  let opened = null;

  const close = () => {
    opened?.classList.remove('is-open');
    if (opened?.matches('.term')) opened.setAttribute('aria-expanded', 'false');
    opened = null;
    card.hidden = true;
  };

  const open = (element, { term, pt, note }) => {
    close();
    opened = element;
    element.classList.add('is-open');
    if (element.matches('.term')) element.setAttribute('aria-expanded', 'true');
    card.classList.toggle('is-sentence', element.matches('.sentence'));
    card.querySelector('.glossary-term').textContent = term;
    card.querySelector('.glossary-pt').textContent = pt;
    card.querySelector('.glossary-note').textContent = note;
    card.hidden = false;
  };

  const onClick = (event) => {
    if (event.target.closest('.glossary-card')) {
      if (event.target.closest('.glossary-close')) close();
      return;
    }
    const target = event.target.closest('.term') ?? event.target.closest('.sentence');
    if (!target || target === opened) {
      close();
      return;
    }
    if (target.matches('.sentence')) {
      open(target, { term: '', pt: target.dataset.translation, note: '' });
      return;
    }
    const entry = glossary[target.dataset.key];
    if (entry) open(target, { term: target.textContent, pt: entry.pt, note: entry.note ?? '' });
  };

  container.addEventListener('click', onClick);
  return () => container.removeEventListener('click', onClick);
}

/**
 * Renders one lesson: text with glossary, grammar, vocabulary, exercises button.
 *
 * @returns {Promise<(() => void) | void>} A cleanup function once rendered.
 */
export async function renderLesson(container, t, context) {
  container.replaceChildren(h('p', { class: 'loading' }, t('lessons.loading')));

  let lesson;
  try {
    lesson = await loadLesson(context.param);
  } catch (error) {
    if (!context.isCurrent()) return undefined;
    const missing = error instanceof ContentError && /does not exist|Unknown lesson/.test(error.message);
    renderContentError(container, t, missing ? 'lessons.error.missing' : 'lessons.error.lesson', error);
    return undefined;
  }
  if (!context.isCurrent()) return undefined;

  context.setTitle(lesson.title);

  // Plain text for text-to-speech: title and paragraphs without glossary marks.
  const spokenText = [lesson.text.title, ...lesson.text.paragraphs]
    .map((text) => splitGlossaryMarks(text).map((segment) => segment.text ?? segment.term).join(''))
    .join('\n');
  const readAloud = createReadAloud({ text: spokenText, urlFor: (speed) => audioUrl(lesson.id, 'text', speed), t });

  container.replaceChildren(h(
    'article',
    { class: 'lesson' },
    h('a', { class: 'back-link', href: '#/lessons' }, t('lessons.back')),
    h(
      'p',
      { class: 'lesson-meta' },
      h('span', { class: 'chip' }, t('lessons.level').replace('{level}', lesson.level)),
      h('span', { class: 'chip' }, t('lessons.minutes').replace('{n}', String(lesson.estimatedMinutes))),
    ),
    h('h1', {}, lesson.title),
    h(
      'section',
      { class: 'reading', 'aria-labelledby': 'text-title' },
      h('div', { class: 'reading-header' }, h('h2', { id: 'text-title', lang: 'en' }, lesson.text.title)),
      readAloud.element,
      h('p', { class: 'reading-hint' }, t(lesson.text.translations ? 'lesson.translation.hint' : 'lesson.glossary.hint')),
      ...lesson.text.paragraphs.map((text, index) => paragraph(text, lesson.text.translations?.[index])),
    ),
    grammarSection(lesson.grammar, t),
    vocabularySection(lesson.glossary, t),
    h(
      'div',
      { class: 'lesson-actions' },
      h('a', { class: 'primary-button', href: `#/exercises/${encodeURIComponent(lesson.id)}` }, t('lesson.exercises')),
    ),
    glossaryCard(t),
  ));

  const unwireTranslations = wireTranslations(container, lesson.glossary);
  return () => {
    unwireTranslations();
    readAloud.cleanup();
  };
}
