import type { AppData } from '../types.ts';

/** BR-08 preview: count records, not individual foreign-key fields. */
export function removalImpact(
  data: AppData,
  key: 'courses' | 'projects' | 'milestones',
  id: string,
  removeTasks = false,
) {
  const course = key === 'courses';
  const milestone = key === 'milestones';
  const milestones = new Set(
    data.milestones
      .filter((m) => key === 'projects' && m.projectId === id)
      .map((m) => m.id),
  );
  const linkedTasks = data.tasks.filter((t) =>
    milestone
      ? t.milestoneId === id
      : course
        ? t.courseId === id
        : t.projectId === id ||
          (t.milestoneId != null && milestones.has(t.milestoneId)),
  );
  const taskIds = new Set(removeTasks ? linkedTasks.map((t) => t.id) : []);
  const references = [
    { label: '任务', count: removeTasks ? 0 : linkedTasks.length },
    {
      label: '工时记录',
      count: data.timeLogs.filter(
        (t) =>
          (milestone
            ? false
            : course
              ? t.courseId === id
              : t.projectId === id) ||
          (t.taskId != null && taskIds.has(t.taskId)),
      ).length,
    },
    {
      label: '成果（保留技能证据）',
      count: data.outcomes.filter((o) =>
        milestone ? false : course ? o.courseId === id : o.projectId === id,
      ).length,
    },
    {
      label: '复盘优先事项',
      count: data.weeklyReviews.reduce(
        (n, w) =>
          n +
          w.nextPriorities.filter(
            (p) => p.taskId != null && taskIds.has(p.taskId),
          ).length,
        0,
      ),
    },
  ];
  return {
    tasks: linkedTasks.length,
    cascade: milestone
      ? []
      : course
        ? [
            {
              label: '知识点',
              count: data.knowledgePoints.filter((k) => k.courseId === id)
                .length,
            },
            {
              label: '错题',
              count: data.mistakes.filter((m) => m.courseId === id).length,
            },
          ]
        : [{ label: '里程碑', count: milestones.size }],
    references,
  };
}
