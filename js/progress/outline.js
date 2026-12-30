export function buildOutline(course, doneIds, isListed = () => true) {
  const levels = course.path.levels.map(({ level, units }) => ({
    level,
    units: units.map(({ id, title, lessons }) => {
      const items = lessons
        .map((lessonId, index) => ({ lesson: course.lessons[lessonId], position: index + 1, done: doneIds.has(lessonId) }))
        .filter((item) => isListed(item.lesson));
      return { id, title, lessons: items, doneCount: items.filter((item) => item.done).length, isCurrent: false };
    }).filter((unit) => unit.lessons.length > 0),
  })).filter((level) => level.units.length > 0);

  const units = levels.flatMap((level) => level.units);
  const current = units.find((unit) => unit.doneCount < unit.lessons.length);
  if (!current) return { levels, next: null };
  current.isCurrent = true;
  return { levels, next: current.lessons.find((item) => !item.done) };
}
