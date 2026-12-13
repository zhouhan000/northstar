import { createEntity, updateEntity, type DataCommand } from './index.ts';
import { toDateString } from '../../domain/dates.ts';
import { weekStats, validReviewStart } from '../../domain/selectors/review.ts';
import type { EntityFields } from '../../domain/types.ts';
import { inverseRemoval } from '../undo.ts';
type Review = EntityFields<'weeklyReviews'>;
const invalid = {
  kind: 'invalid',
  issues: [{ path: 'nextPriorities', message: '请检查本周记录及关联任务。' }],
} as const;
function put(start: string, patch: Partial<Review>): DataCommand {
  return (d, c) => {
    if (!validReviewStart(d, start)) return invalid;
    const r = d.weeklyReviews.find((x) => x.weekStart === start);
    return (
      r
        ? updateEntity('weeklyReviews', r.id, patch)
        : createEntity('weeklyReviews', {
            weekStart: start,
            nextPriorities: [],
            status: 'draft',
            ...patch,
          })
    )(d, c);
  };
}
export function writeReview(
  start: string,
  patch: Pick<Review, 'wins' | 'blockers' | 'lessons'>,
) {
  return put(start, patch);
}
export function addPriority(
  start: string,
  text: string,
  taskId?: string,
): DataCommand {
  return (d, c) => {
    const list =
      d.weeklyReviews.find((x) => x.weekStart === start)?.nextPriorities ?? [];
    const title = taskId
      ? d.tasks.find((t) => t.id === taskId)?.title
      : text.trim();
    if (
      !title ||
      list.length >= 3 ||
      (taskId && list.some((p) => p.taskId === taskId))
    )
      return invalid;
    return put(start, {
      nextPriorities: [
        ...list,
        { id: c.newId('priority'), text: title, taskId: taskId || null },
      ],
    })(d, c);
  };
}
export function convertPriorityToTask(start: string, id: string): DataCommand {
  return (d, c) => {
    const list =
      d.weeklyReviews.find((x) => x.weekStart === start)?.nextPriorities ?? [];
    const p = list.find((x) => x.id === id);
    if (!p || p.taskId) return invalid;
    const a = createEntity('tasks', {
      title: p.text,
      priority: 2,
      status: 'todo',
      kind: 'general',
      skillIds: [],
    })(d, c);
    if (a.kind !== 'ok') return a;
    return put(start, {
      nextPriorities: list.map((x) =>
        x.id === id ? { ...x, taskId: a.data.tasks.at(-1)!.id } : x,
      ),
    })(a.data, c);
  };
}
export function removePriority(start: string, id: string): DataCommand {
  return (d, c) => {
    const list =
      d.weeklyReviews.find((x) => x.weekStart === start)?.nextPriorities ?? [];
    if (!list.some((p) => p.id === id)) return invalid;
    const a = put(start, { nextPriorities: list.filter((x) => x.id !== id) })(
      d,
      c,
    );
    return a.kind === 'ok' ? { ...a, restore: inverseRemoval(d, a.data) } : a;
  };
}
export function finalizeWeek(start: string): DataCommand {
  return (d, c) => {
    if (
      !validReviewStart(d, start) ||
      start > toDateString(c.clock(), d.settings.timezone) ||
      d.weeklyReviews.some(
        (r) => r.weekStart === start && r.status === 'finalized',
      )
    )
      return invalid;
    return put(start, {
      status: 'finalized',
      finalizedAt: c.clock().toISOString(),
      snapshot: weekStats(d, start),
    })(d, c);
  };
}
