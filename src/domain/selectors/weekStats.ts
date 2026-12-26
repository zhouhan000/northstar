import { addDays, isInRange, toDateString, weekRange } from '../dates.ts';
import type { AppData, Task } from '../types.ts';
import { taskArea } from './priority.ts';

export function weekCompletion(data: AppData, today: string) {
  const [start, end] = weekRange(today, data.settings.weekStartsOn);
  const days = Array.from({ length: 7 }, (_, index) => ({
    date: addDays(start, index),
    completed: 0,
  }));
  const doneByDate = new Map(days.map((day) => [day.date, day]));
  const taskIds: string[] = [];
  let completed = 0;
  for (const task of data.tasks) {
    if (task.status === 'dropped') continue;
    const completedOn = task.completedAt
      ? toDateString(new Date(task.completedAt), data.settings.timezone)
      : undefined;
    const day = completedOn ? doneByDate.get(completedOn) : undefined;
    if (!day && (!task.dueDate || !isInRange(task.dueDate, start, end)))
      continue;
    taskIds.push(task.id);
    if (task.status === 'done') {
      completed += 1;
      if (day) day.completed += 1;
    }
  }
  return { start, end, days, taskIds, completed, total: taskIds.length };
}

export const timeCategories = {
  academic: '学业',
  tech: '技术与项目',
  career: '求职',
  income: '副业',
  other: '其他',
} as const;
export function taskTimeCategory(
  task: Task | undefined,
  data: AppData,
): keyof typeof timeCategories {
  const area = task ? taskArea(task, data) : 'general';
  return area === 'general' ? 'other' : area;
}
export function weekTime(data: AppData, today: string, fixedStart?: string) {
  const start = fixedStart ?? weekRange(today, data.settings.weekStartsOn)[0];
  const end = addDays(start, 6);
  const byCategory = { academic: 0, tech: 0, career: 0, income: 0, other: 0 };
  const entries = data.timeLogs.filter(({ date }) =>
    isInRange(date, start, end),
  );
  for (const { minutes, category } of entries) byCategory[category] += minutes;
  return {
    start,
    end,
    byCategory,
    total: entries.reduce((sum, entry) => sum + entry.minutes, 0),
    count: entries.length,
  };
}

export function weeklyHours(current: number, previous: number) {
  const format = (minutes: number) =>
    (minutes / 60).toFixed(1) + ' 小时（' + minutes + ' 分钟）';
  const delta = current - previous;
  return [
    format(current),
    format(previous),
    (delta > 0 ? '+' : '') + format(delta),
  ];
}
