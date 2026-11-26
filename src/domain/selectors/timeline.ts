import type { AppData } from '../types.ts';
import { addDays, diffDays } from '../dates.ts';

export interface AxisEvent {
  id: string;
  date: string;
  title: string;
  kind: 'target' | 'task' | 'exam' | 'milestone' | 'application' | 'interview';
}

export function nextTarget(goals: AppData['goals'], today: string) {
  return goals
    .filter(
      ({ targetDate, status }) =>
        status === 'active' && targetDate && targetDate > today,
    )
    .sort(
      (a, b) =>
        a.targetDate!.localeCompare(b.targetDate!) || a.id.localeCompare(b.id),
    )[0];
}

export function buildTimelineEvents(data: AppData): AxisEvent[] {
  return [
    ...data.goals.flatMap(({ id, title, targetDate, status }) =>
      status === 'active' && targetDate
        ? [{ id, title, date: targetDate, kind: 'target' as const }]
        : [],
    ),
    ...data.tasks.flatMap(({ id, title, dueDate, status }) =>
      (status === 'todo' || status === 'doing') && dueDate
        ? [{ id, title, date: dueDate, kind: 'task' as const }]
        : [],
    ),
  ];
}

export function buildAxisModel(
  events: readonly AxisEvent[],
  today: string,
  width: number,
  days: number,
) {
  const range = Math.max(1, days);
  const todayX = width * 0.12;
  const end = addDays(today, range);
  const xAt = (date: string) => {
    const offset = diffDays(date, today);
    return offset < 0
      ? todayX * (1 + Math.max(-7, offset) / 7)
      : todayX + ((width - todayX) * offset) / range;
  };
  const ordered = events
    .filter(({ date }) => date <= end)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.kind.localeCompare(b.kind) ||
        a.id.localeCompare(b.id),
    );
  const groups: { x: number; lane: number; events: AxisEvent[] }[] = [];
  for (const event of ordered) {
    const x = xAt(event.date);
    const prior = groups.at(-1);
    if (prior && x - xAt(prior.events.at(-1)!.date) < 56)
      prior.events.push(event);
    else groups.push({ x, lane: groups.length % 2, events: [event] });
  }
  const ticks: { date: string; x: number; kind: 'week' | 'month' }[] = [];
  // Advance by weeks or months, preserving exact month boundaries in long views.
  const weekStep = 7 * Math.max(1, Math.ceil(range / 112));
  for (let index = weekStep; index <= range; index += weekStep) {
    const date = addDays(today, index);
    if (!date.endsWith('-01')) ticks.push({ date, x: xAt(date), kind: 'week' });
  }
  const [startYear, startMonth] = today.split('-').map(Number);
  let month = startMonth!,
    year = startYear!;
  while (true) {
    const date = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
    if (date > end) break;
    if (date > today) ticks.push({ date, x: xAt(date), kind: 'month' });
    if (month === 12) {
      month = 1;
      year += 1;
    } else month += 1;
  }
  return {
    todayX,
    end,
    groups,
    events: ordered,
    ticks: ticks.sort((a, b) => a.x - b.x),
  };
}
