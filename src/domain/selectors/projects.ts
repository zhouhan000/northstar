import { toDateString } from '../dates.ts';
import type { AppData, Entity } from '../types.ts';

export const PROJECT_STATUS_LABELS = {
  idea: '想法',
  active: '进行中',
  paused: '暂停',
  shipped: '已发布',
  archived: '归档',
} as const;
export const PROJECT_KIND_LABELS = {
  portfolio: '作品集',
  learning: '学习',
  tool: '工具',
} as const;

export function projectProgress(data: AppData, projectId: string) {
  const milestones = data.milestones.filter((m) => m.projectId === projectId);
  const milestoneIds = new Set(milestones.map((m) => m.id));
  const tasks = data.tasks.filter(
    (t) =>
      t.projectId === projectId ||
      (t.milestoneId != null && milestoneIds.has(t.milestoneId)),
  );
  const taskIds = new Set(tasks.map((t) => t.id));
  const timeLogs = data.timeLogs.filter(
    (t) =>
      t.projectId === projectId || (t.taskId != null && taskIds.has(t.taskId)),
  );
  const outcomes = data.outcomes
    .filter((o) => o.projectId === projectId)
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const activity = [
    ...tasks.flatMap((t) =>
      t.status === 'done' && t.completedAt
        ? [toDateString(new Date(t.completedAt), data.settings.timezone)]
        : [],
    ),
    ...timeLogs.map((t) => t.date),
    ...outcomes.map((o) => o.date),
  ];
  const nextMilestone = milestones
    .filter((m) => m.status === 'todo')
    .sort(
      (a, b) =>
        (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31') ||
        a.id.localeCompare(b.id),
    )[0];
  return {
    milestones,
    tasks,
    timeLogs,
    outcomes,
    nextMilestone,
    taskGroups: [
      ...milestones.map((m) => ({
        id: m.id,
        title: m.title,
        tasks: tasks.filter((t) => t.milestoneId === m.id),
      })),
      {
        id: 'unassigned',
        title: '未分组任务',
        tasks: tasks.filter((t) => t.milestoneId == null),
      },
    ],
    milestoneCount: {
      done: milestones.filter((m) => m.status === 'done').length,
      total: milestones.length,
    },
    taskCount: {
      done: tasks.filter((t) => t.status === 'done').length,
      total: tasks.filter((t) => t.status !== 'dropped').length,
    },
    recentActivity: activity.sort().at(-1),
  };
}

export function projectsModel(
  data: AppData,
  status: Entity<'projects'>['status'] | 'all' = 'all',
) {
  return data.projects
    .filter((p) => status === 'all' || p.status === status)
    .map((project) => ({ project, ...projectProgress(data, project.id) }));
}
