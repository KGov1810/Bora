import { h } from '../dom.js';
import { loadCourse } from '../content/load.js';
import { buildOutline } from '../progress/outline.js';
import { refreshSummary } from '../progress/refresh.js';
import { summaryCache } from '../progress/summary-cache.js';
import { renderContentError } from './lesson.js';

export const NO_PROGRESS = { rounds: [], exercises: [] };
const openedUnits = new Map();

function lessonLink({ lesson, position, done }, { route, details, t }) {
  return h(
    'li',
    {},
    h(
      'a',
      { class: `lesson-link${done ? ' is-done' : ''}`, href: `#/${route}/${encodeURIComponent(lesson.id)}` },
      h('span', { class: 'lesson-number', 'aria-hidden': 'true' }, done ? '✓' : String(position)),
      h(
        'span',
        { class: 'lesson-link-text' },
        h('span', { class: 'lesson-link-title' }, lesson.title),
        h('span', { class: 'lesson-link-meta' }, details(lesson)),
        done ? h('span', { class: 'visually-hidden' }, t('list.done')) : null,
      ),
    ),
  );
}

function unitSection(unit, options) {
  const { route, t } = options;
  const key = `${route}/${unit.id}`;
  const total = unit.lessons.length;
  const isDone = unit.doneCount === total;
  const count = t('list.count').replace('{done}', String(unit.doneCount)).replace('{total}', String(total));
  const summary = h(
    'summary',
    { class: 'unit-summary' },
    h('h3', { class: 'unit-title' }, unit.title),
    h('span', { class: `unit-count${isDone ? ' is-done' : ''}` }, isDone ? `✓ ${count}` : count),
  );
  const section = h(
    'details',
    { class: 'unit' },
    summary,
    h('ol', { class: 'lesson-list' }, ...unit.lessons.map((item) => lessonLink(item, options))),
  );
  section.open = openedUnits.get(key) ?? unit.isCurrent;
  summary.addEventListener('click', () => openedUnits.set(key, !section.open));
  return section;
}

export function nextCard({ lesson }, { route, t }) {
  return h(
    'a',
    { class: 'next-lesson', href: `#/${route}/${encodeURIComponent(lesson.id)}` },
    h('span', { class: 'next-lesson-label' }, t('list.next')),
    h('span', { class: 'next-lesson-title' }, lesson.title),
  );
}

export async function renderLessonList(container, t, context, { route, isListed, getProgress }) {
  container.replaceChildren(h('p', { class: 'loading' }, t('lessons.loading')));

  let course;
  try {
    course = await loadCourse();
  } catch (error) {
    if (context.isCurrent()) renderContentError(container, t, 'lessons.error.course', error);
    return;
  }
  if (!context.isCurrent()) return;

  const draw = (summary) => {
    const { doneIds, details } = getProgress(summary, course);
    const { levels, next } = buildOutline(course, doneIds, isListed);
    const options = { route, details, t };
    const { scrollTop } = container;
    container.replaceChildren(h(
      'div',
      { class: 'page' },
      h('h1', {}, t(`${route}.title`)),
      h('p', { class: 'intro' }, t(`${route}.intro`)),
      next ? nextCard(next, options) : null,
      ...levels.map(({ level, units }) => h(
        'section',
        { class: 'level', 'aria-labelledby': `level-${level}` },
        h('h2', { id: `level-${level}` }, t('lessons.level').replace('{level}', level)),
        ...units.map((unit) => unitSection(unit, options)),
      )),
      levels.length === 0 ? h('p', { class: 'empty-state' }, t(`${route}.soon`)) : null,
    ));
    container.scrollTop = scrollTop;
  };

  const cached = summaryCache.get()?.summary ?? NO_PROGRESS;
  draw(cached);
  const fresh = await refreshSummary();
  if (fresh && context.isCurrent() && JSON.stringify(fresh) !== JSON.stringify(cached)) draw(fresh);
}
