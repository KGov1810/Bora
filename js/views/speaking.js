import { h } from '../dom.js';
import { loadCourse } from '../content/load.js';
import { renderContentError } from './lesson.js';
import { renderSpeakingSession } from './speaking-session.js';

function speakingLink(lesson, position, t) {
  return h(
    'li',
    {},
    h(
      'a',
      { class: 'lesson-link', href: `#/speaking/${encodeURIComponent(lesson.id)}` },
      h('span', { class: 'lesson-number', 'aria-hidden': 'true' }, String(position)),
      h(
        'span',
        { class: 'lesson-link-text' },
        h('span', { class: 'lesson-link-title' }, lesson.title),
        h('span', { class: 'lesson-link-meta' }, t('speaking.count').replace('{n}', String(lesson.oral.length))),
      ),
    ),
  );
}

function unitSection(unit, lessons, t) {
  const links = unit.lessons
    .map((id, index) => (lessons[id].oral ? speakingLink(lessons[id], index + 1, t) : null))
    .filter(Boolean);
  if (links.length === 0) return null;
  return h(
    'section',
    { class: 'unit', 'aria-labelledby': `speaking-unit-${unit.id}` },
    h('h3', { id: `speaking-unit-${unit.id}` }, unit.title),
    h('ol', { class: 'lesson-list' }, ...links),
  );
}

async function renderList(container, t, context) {
  container.replaceChildren(h('p', { class: 'loading' }, t('lessons.loading')));

  let course;
  try {
    course = await loadCourse();
  } catch (error) {
    if (context.isCurrent()) renderContentError(container, t, 'lessons.error.course', error);
    return;
  }
  if (!context.isCurrent()) return;

  const units = course.path.levels.flatMap((level) => level.units)
    .map((unit) => unitSection(unit, course.lessons, t))
    .filter(Boolean);

  container.replaceChildren(h(
    'div',
    { class: 'page' },
    h('h1', {}, t('speaking.title')),
    h('p', { class: 'intro' }, t('speaking.intro')),
    ...(units.length > 0 ? units : [h('p', { class: 'empty-state' }, t('speaking.soon'))]),
  ));
}

export function render(container, t, context) {
  if (context.param) return renderSpeakingSession(container, t, context);
  return renderList(container, t, context);
}
