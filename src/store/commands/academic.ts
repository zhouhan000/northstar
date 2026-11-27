import { toDateString } from '../../domain/dates.ts';
import type { Task } from '../../domain/types.ts';
import { updateEntity, validateChange, type DataCommand } from './index.ts';

export function addReviewTasks(courseId: string, lines: string): DataCommand {
  return (data, { clock, newId }) => {
    const titles = lines
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (!data.courses.some((c) => c.id === courseId) || !titles.length)
      return {
        kind: 'invalid',
        issues: [
          {
            path: 'titles',
            message: '请选择有效课程，并输入至少一条复习任务。',
          },
        ],
      };
    const at = clock().toISOString();
    const rows: Task[] = titles.map((title) => ({
      id: newId('task'),
      createdAt: at,
      updatedAt: at,
      origin: 'user',
      title,
      kind: 'review',
      status: 'todo',
      priority: 2,
      area: 'academic',
      courseId,
      skillIds: [],
    }));
    return validateChange({ ...data, tasks: [...data.tasks, ...rows] });
  };
}

export function reviewMistake(id: string): DataCommand {
  return (data, context) => {
    const mistake = data.mistakes.find((m) => m.id === id);
    if (!mistake)
      return {
        kind: 'invalid',
        issues: [{ path: 'mistakes', message: '这条错题已不存在。' }],
      };
    return updateEntity('mistakes', id, {
      reviewCount: mistake.reviewCount + 1,
      lastReviewedOn: toDateString(context.clock(), data.settings.timezone),
    })(data, context);
  };
}
