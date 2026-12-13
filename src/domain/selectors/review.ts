import type { AppData } from '../types.ts';
import { addDays, toDateString, weekStart } from '../dates.ts';
import { weekTime } from './weekStats.ts';
import { paidTotal } from './pathways.ts';
export function weekStats(d: AppData, start: string) {
  const end = addDays(start, 6);
  const within = (date?: string) => !!date && date >= start && date <= end;
  const done = (stamp?: string) =>
    !!stamp && within(toDateString(new Date(stamp), d.settings.timezone));
  const tasks = d.tasks.filter(
    (t) => t.status === 'done' && done(t.completedAt),
  );
  const milestones = d.milestones.filter(
    (m) => m.status === 'done' && done(m.doneAt),
  );
  const parents = new Map(d.milestones.map((m) => [m.id, m.projectId]));
  const projects = d.projects
    .map((p) => ({
      name: p.name,
      tasks: tasks.filter(
        (t) => (t.projectId ?? parents.get(t.milestoneId ?? '')) === p.id,
      ).length,
      milestones: milestones.filter((m) => m.projectId === p.id).length,
    }))
    .filter((p) => p.tasks || p.milestones);
  const paid = d.orders.filter(
    (o) =>
      o.status === 'paid' && within(o.receivedOn) && o.receivedAmount != null,
  );
  return {
    start,
    end,
    completed: tasks.map((t) => t.title),
    projects,
    time: weekTime(d, start, start).byCategory,
    previous: weekTime(d, start, addDays(start, -7)).byCategory,
    changes: d.skillChanges
      .filter((c) => within(c.date))
      .map((c) => ({
        name: d.skills.find((s) => s.id === c.skillId)!.name,
        date: c.date,
        from: c.from,
        to: c.to,
        note: c.note ?? '',
      })),
    outcomes: d.outcomes.filter((o) => within(o.date)).map((o) => o.title),
    income: paid.length ? paidTotal(paid) : null,
  };
}
import { dateSchema } from '../schema.ts';
export function supportedWeek(start: string) {
  return (
    start >= '0001-01-08' &&
    start <= '9999-12-24' &&
    dateSchema.safeParse(start).success
  );
}
export function validReviewStart(d: AppData, start: string) {
  return (
    supportedWeek(start) &&
    (d.weeklyReviews.some((w) => w.weekStart === start) ||
      weekStart(start, d.settings.weekStartsOn) === start)
  );
}
export function historyWeeks(d: AppData) {
  const weeks = new Set(d.weeklyReviews.map((r) => r.weekStart));
  const add = (date?: string) => {
    if (date) weeks.add(weekStart(date, d.settings.weekStartsOn));
  };
  for (const row of [...d.timeLogs, ...d.skillChanges, ...d.outcomes])
    add(row.date);
  for (const t of d.tasks)
    if (t.completedAt)
      add(toDateString(new Date(t.completedAt), d.settings.timezone));
  for (const m of d.milestones)
    if (m.doneAt) add(toDateString(new Date(m.doneAt), d.settings.timezone));
  for (const o of d.orders) if (o.status === 'paid') add(o.receivedOn);
  return [...weeks].filter(supportedWeek).sort().reverse();
}
