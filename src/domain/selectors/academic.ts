import { formatCountdown } from '../dates.ts';
import type { AppData } from '../types.ts';
import { examModeState } from './exams.ts';

export const MASTERY_LABELS = [
  '未评估',
  '不会',
  '模糊',
  '基本掌握',
  '熟练',
] as const;

export function courseProgress(data: AppData, courseId: string) {
  const tasks = data.tasks.filter(
    (t) =>
      t.courseId === courseId && t.kind === 'review' && t.status !== 'dropped',
  );
  const points = data.knowledgePoints
    .filter((k) => k.courseId === courseId)
    .sort(
      (a, b) =>
        (a.mastery ?? -1) - (b.mastery ?? -1) ||
        (a.chapter ?? '').localeCompare(b.chapter ?? '') ||
        a.id.localeCompare(b.id),
    );
  const mistakes = data.mistakes.filter((m) => m.courseId === courseId);
  const chapters = [...new Set(points.map((p) => p.chapter || '未分章节'))]
    .sort((a, b) => a.localeCompare(b))
    .map((title) => ({
      title,
      points: points.filter((p) => (p.chapter || '未分章节') === title),
    }));
  return {
    tasks,
    points,
    chapters,
    mistakes,
    review: {
      done: tasks.filter((t) => t.status === 'done').length,
      total: tasks.length,
    },
    mastery: MASTERY_LABELS.map((label, i) => ({
      label,
      count: points.filter((k) => (k.mastery ?? -1) === i - 1).length,
    })),
    openMistakes: mistakes.filter((m) => m.status === 'open').length,
  };
}

export function academicModel(data: AppData, today: string, examView: boolean) {
  const exam = examModeState(data, today);
  const courses = (
    examView && exam.next
      ? data.courses.filter((c) => c.id === exam.next?.course.id)
      : data.courses
  ).map((course) => ({
    course,
    countdown: course.examDate
      ? formatCountdown(course.examDate, today)
      : '尚未设置考试日期',
    ...courseProgress(data, course.id),
  }));
  return { exam, courses };
}
