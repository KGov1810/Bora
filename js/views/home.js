import { h } from '../dom.js';
import { loadCourse } from '../content/load.js';
import { buildOutline } from '../progress/outline.js';
import { refreshSummary } from '../progress/refresh.js';
import { summaryCache } from '../progress/summary-cache.js';
import { practicedIds } from '../progress/summary.js';
import { NO_PROGRESS, nextCard } from './lesson-list.js';

// Placeholder levels until the `progress` module stores the real ones.
const LEVELS = [
  { code: 'A2', state: 'current' },
  { code: 'B1', state: 'next' },
  { code: 'B2', state: 'later' },
];

const CAPTION_KEYS = {
  current: 'home.path.current',
  next: 'home.path.next',
};

async function fillNextLesson(slot, t, context) {
  let course;
  try {
    course = await loadCourse();
  } catch (error) {
    console.error('Could not load the next lesson:', error);
    return;
  }
  const draw = (summary) => {
    const { next } = buildOutline(course, practicedIds(summary, course));
    slot.replaceChildren(next ? nextCard(next, { route: 'lessons', t }) : h('p', { class: 'intro' }, t('exercises.summary.end')));
  };
  draw(summaryCache.get()?.summary ?? NO_PROGRESS);
  const fresh = await refreshSummary();
  if (fresh && context.isCurrent()) draw(fresh);
}

/**
 * Renders the home screen: greeting, introduction and the level path.
 *
 * @param {HTMLElement} container - The view container to fill.
 * @param {(key: string) => string} t - The translation function.
 * @param {{ isCurrent: () => boolean }} context - The view context.
 */
export function render(container, t, context) {
  const nextLesson = h('div', { class: 'home-next' });
  const levels = LEVELS.map(({ code, state }) => h(
    'li',
    { 'data-state': state },
    h('span', { class: 'level-badge' }, code),
    h('span', { class: 'level-caption' }, CAPTION_KEYS[state] ? t(CAPTION_KEYS[state]) : ''),
  ));

  container.replaceChildren(h(
    'div',
    { class: 'home' },
    h('h1', { class: 'wordmark' }, t('app.name')),
    h('h2', {}, t('home.greeting')),
    h('p', { class: 'intro' }, t('home.intro')),
    nextLesson,
    h(
      'section',
      { class: 'level-path', 'aria-labelledby': 'level-path-title' },
      h('h3', { id: 'level-path-title' }, t('home.path.label')),
      h('ol', {}, ...levels),
    ),
  ));
  fillNextLesson(nextLesson, t, context);
}
