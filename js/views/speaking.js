import { computeOralProgress } from '../progress/summary.js';
import { renderLessonList } from './lesson-list.js';
import { renderSpeakingSession } from './speaking-session.js';

function getProgress(summary, course, t) {
  const scores = new Map(computeOralProgress(summary, course).lessons.map((lesson) => [lesson.id, lesson]));
  return {
    doneIds: new Set([...scores.values()].filter((score) => score.done).map((score) => score.id)),
    details: ({ id }) => {
      const { best, total } = scores.get(id);
      if (best === null) return t('speaking.count').replace('{n}', String(total));
      return t('speaking.best').replace('{best}', String(best)).replace('{total}', String(total));
    },
  };
}

export function render(container, t, context) {
  if (context.param) return renderSpeakingSession(container, t, context);
  return renderLessonList(container, t, context, {
    route: 'speaking',
    isListed: (lesson) => Boolean(lesson.oral),
    getProgress: (summary, course) => getProgress(summary, course, t),
  });
}
