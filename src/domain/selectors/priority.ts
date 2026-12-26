import { diffDays } from '../dates.ts';
import type { AppData, Task } from '../types.ts';
import { examModeState } from './exams.ts';

export const priorityLabels = { 1: '高', 2: '中', 3: '低' } as const;
export const areaLabels = {
  academic: '学业',
  tech: '技术学习',
  career: '实习准备',
  income: '副业',
  general: '通用',
} as const;

export function taskArea(task: Task, data: AppData): keyof typeof areaLabels {
  if (task.area) return task.area;
  if (task.courseId) return 'academic';
  if (task.projectId)
    return data.projects.find(({ id }) => id === task.projectId)?.kind ===
      'tool'
      ? 'income'
      : 'tech';
  return data.goals.find(({ id }) => id === task.goalId)?.area ?? 'general';
}

export interface TaskScore {
  deferHint?: string;
  primaryReason?: string;
  task: Task;
  reasons: { label: string; points: number }[];
  score: number;
}

function urgency(days: number | undefined) {
  if (days === undefined) return { label: '未设截止日', points: 5 };
  if (days < 0)
    return {
      label: `已逾期 ${-days} 天`,
      points: 100 + Math.min(-days, 10) * 2,
    };
  if (days === 0) return { label: '今天截止', points: 90 };
  return {
    label: `${days} 天后截止`,
    points:
      days === 1 ? 70 : days === 2 ? 55 : days <= 7 ? 40 - (days - 3) * 3 : 10,
  };
}

export function scoreTask(
  task: Task,
  data: AppData,
  today: string,
  exam = examModeState(data, today),
): TaskScore | undefined {
  if (task.status !== 'todo' && task.status !== 'doing') return;
  const days = task.dueDate ? diffDays(task.dueDate, today) : undefined;
  const reasons = [
    urgency(days),
    {
      label: `优先级 ${priorityLabels[task.priority]}`,
      points: (3 - task.priority) * 15,
    },
  ];
  if (exam.active) {
    const course = data.courses.find(({ id }) => id === task.courseId);
    if (course?.examDate) {
      const remaining = diffDays(course.examDate, today);
      if (remaining >= 0 && remaining <= exam.threshold) {
        reasons.push({
          label: `考试在 ${remaining} 天后（考试期）`,
          points:
            40 +
            Math.round(((exam.threshold - remaining) / exam.threshold) * 20),
        });
      }
    }
    if (taskArea(task, data) !== 'academic' && (days === undefined || days > 2))
      reasons.push({ label: '考试期非学业任务', points: -25 });
  }
  if (
    data.goals.some(
      ({ id, status }) => id === task.goalId && status === 'active',
    )
  )
    reasons.push({ label: '关联进行中的目标', points: 5 });
  const milestone = data.milestones.find(({ id }) => id === task.milestoneId);
  if (milestone?.dueDate) {
    const remaining = diffDays(milestone.dueDate, today);
    if (remaining >= 0 && remaining <= 7)
      reasons.push({ label: '里程碑 7 天内到期', points: 10 });
  }
  if (task.status === 'doing')
    reasons.push({ label: '任务进行中', points: 10 });
  return {
    task,
    reasons,
    primaryReason: reasons.reduce((best, item) =>
      item.points > best.points ? item : best,
    ).label,
    deferHint:
      exam.active &&
      taskArea(task, data) !== 'academic' &&
      (days === undefined ||
        (days > 2 && (!exam.next || days >= exam.next.days)))
        ? '考试后再做'
        : undefined,
    score: reasons.reduce((sum, { points }) => sum + points, 0),
  };
}

export function compareTaskDates(a: Task, b: Task) {
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === undefined) return 1;
    if (b.dueDate === undefined) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  if (a.estimateMin !== b.estimateMin) {
    if (a.estimateMin === undefined) return 1;
    if (b.estimateMin === undefined) return -1;
    return a.estimateMin - b.estimateMin;
  }
  const instant = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (instant) return instant;
  const submillisecond = (timestamp: string) =>
    (timestamp.match(/\.(\d+)/)?.[1] ?? '').slice(3).replace(/0+$/, '');
  const fractionA = submillisecond(a.createdAt);
  const fractionB = submillisecond(b.createdAt);
  if (fractionA !== fractionB) return fractionA < fractionB ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function rankTasks(data: AppData, today: string) {
  const exam = examModeState(data, today);
  return data.tasks
    .flatMap((task) => {
      const result = scoreTask(task, data, today, exam);
      return result ? [result] : [];
    })
    .sort((a, b) => b.score - a.score || compareTaskDates(a.task, b.task));
}

export function getTodayFocus(scores: readonly TaskScore[]) {
  // Always offer the highest active task. Only positive scores qualify as alternatives.
  return scores.filter(({ score }, i) => i === 0 || score > 0).slice(0, 4);
}
