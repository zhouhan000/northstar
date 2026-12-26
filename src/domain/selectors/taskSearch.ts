import type { AppData } from '../types.ts';
import { addDays } from '../dates.ts';
import { taskArea, compareTaskDates } from './priority.ts';
export function searchTasks(
  data: AppData,
  today: string,
  filters: Record<'status' | 'area' | 'association' | 'due' | 'sort', string>,
  term: string,
  scores: ReadonlyMap<string, { score: number }>,
  source: string | null,
  weekIds?: readonly string[],
) {
  const query = term.trim().toLowerCase();
  const [associationKey, ...associationIdParts] =
    filters.association.split(':');
  const associationId = associationIdParts.join(':');
  return data.tasks
    .filter((task) => {
      if (source) return task.id === source;
      if (
        query &&
        ![task.title, task.notes].some((value) =>
          value?.toLowerCase().includes(query),
        )
      )
        return false;
      if (weekIds && !weekIds.includes(task.id)) return false;
      if (filters.status && task.status !== filters.status) return false;
      if (filters.area && taskArea(task, data) !== filters.area) return false;
      if (
        associationKey === 'skillIds' &&
        !task.skillIds.includes(associationId)
      )
        return false;
      if (
        (associationKey === 'goalId' ||
          associationKey === 'courseId' ||
          associationKey === 'projectId' ||
          associationKey === 'milestoneId') &&
        task[associationKey] !== associationId
      )
        return false;
      const due = task.dueDate;
      return (
        !filters.due ||
        (filters.due === 'none' && !due) ||
        Boolean(
          due &&
          ((filters.due === 'late' &&
            due < today &&
            (task.status === 'todo' || task.status === 'doing')) ||
            (filters.due === 'today' && due === today) ||
            (filters.due === 'soon' &&
              due >= today &&
              due <= addDays(today, 7))),
        )
      );
    })
    .sort((a, b) => {
      if (filters.sort === 'priority')
        return a.priority - b.priority || compareTaskDates(a, b);
      if (filters.sort === 'date') return compareTaskDates(a, b);
      const scoreA = scores.get(a.id)?.score ?? -Infinity,
        scoreB = scores.get(b.id)?.score ?? -Infinity;
      return (
        (scoreA === scoreB ? 0 : scoreB - scoreA) || compareTaskDates(a, b)
      );
    });
}
