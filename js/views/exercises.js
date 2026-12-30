import { practicedIds } from '../progress/summary.js';
import { renderExerciseSession } from './exercise-session.js';
import { renderLessonList } from './lesson-list.js';

export function render(container, t, context) {
  if (context.param) return renderExerciseSession(container, t, context);
  return renderLessonList(container, t, context, {
    route: 'exercises',
    getProgress: (summary, course) => ({
      doneIds: practicedIds(summary, course),
      details: (lesson) => t('exercises.count').replace('{n}', String(lesson.exercises.length)),
    }),
  });
}
