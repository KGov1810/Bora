import { h } from '../dom.js';
import { createApiClient } from '../api/client.js';
import { createCodeStore } from '../api/storage.js';
import { API_BASE_URL } from '../config.js';
import { loadCourse } from '../content/load.js';
import { recorder } from '../progress/recorder.js';
import { computeOralProgress } from '../progress/summary.js';
import { summaryCache } from '../progress/summary-cache.js';
import { renderContentError } from './lesson.js';
import { renderSpeakingSession } from './speaking-session.js';

function linkDetails(lesson, score, t) {
  if (!score || score.best === null) return t('speaking.count').replace('{n}', String(lesson.oral.length));
  const best = t('speaking.best').replace('{best}', String(score.best)).replace('{total}', String(score.total));
  return score.done ? `✓ ${best}` : best;
}

function speakingLink(lesson, position, score, t) {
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
        h('span', { class: 'lesson-link-meta' }, linkDetails(lesson, score, t)),
      ),
    ),
  );
}

function unitSection(unit, lessons, scores, t) {
  const links = unit.lessons
    .map((id, index) => (lessons[id].oral ? speakingLink(lessons[id], index + 1, scores.get(id), t) : null))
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

  const draw = (summary) => {
    const progress = summary ? computeOralProgress(summary, course) : { lessons: [] };
    const scores = new Map(progress.lessons.map((lesson) => [lesson.id, lesson]));
    drawList(container, course, scores, t);
  };

  draw(summaryCache.get()?.summary);

  const code = createCodeStore().get();
  if (!code) return;
  await recorder.sync();
  const result = await createApiClient({ baseUrl: API_BASE_URL }).getSummary(code);
  if (result.status !== 'ok') return;
  summaryCache.set(result.summary);
  if (context.isCurrent()) draw(result.summary);
}

function drawList(container, course, scores, t) {
  const units = course.path.levels.flatMap((level) => level.units)
    .map((unit) => unitSection(unit, course.lessons, scores, t))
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
