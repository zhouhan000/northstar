import { diffDays } from '../dates.ts';
import type { AppData } from '../types.ts';

export function getNextExam(courses: AppData['courses'], today: string) {
  const coursesWithDates = courses.filter(
    (course) =>
      course.status === 'active' && course.examDate && course.examDate >= today,
  );
  const course = coursesWithDates.sort(
    (a, b) =>
      a.examDate!.localeCompare(b.examDate!) || a.id.localeCompare(b.id),
  )[0];
  return course?.examDate
    ? { course, days: diffDays(course.examDate, today) }
    : undefined;
}

export function examModeState(data: AppData, today: string) {
  const threshold = Math.max(1, data.settings.examLeadDays);
  const next = getNextExam(data.courses, today);
  const near = next !== undefined && next.days <= threshold;
  const mode = data.settings.examMode;
  return {
    active: mode === 'on' || (mode === 'auto' && near),
    reason:
      mode === 'off' ? 'off' : near ? 'exam' : mode === 'on' ? 'manual' : 'off',
    next,
    threshold,
  } as const;
}
