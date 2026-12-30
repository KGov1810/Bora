import { practicedIds } from '../progress/summary.js';
import { renderLesson } from './lesson.js';
import { renderLessonList } from './lesson-list.js';

export function render(container, t, context) {
  if (context.param) return renderLesson(container, t, context);
  return renderLessonList(container, t, context, {
    route: 'lessons',
    getProgress: (summary, course) => ({
      doneIds: practicedIds(summary, course),
      details: (lesson) => t('lessons.minutes').replace('{n}', String(lesson.estimatedMinutes)),
    }),
  });
}
