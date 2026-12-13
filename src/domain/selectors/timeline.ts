import type { AppData } from '../types.ts';
import { addDays, diffDays } from '../dates.ts';

export interface AxisEvent {
  id: string;
  date: string;
  title: string;
  kind: 'target' | 'task' | 'exam' | 'milestone' | 'application' | 'interview';
  sourceId?: string;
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
    ...data.courses.flatMap((c) =>
      c.examDate
        ? [{ id: c.id, title: c.name, date: c.examDate, kind: 'exam' as const }]
        : [],
    ),
    ...data.applications.flatMap((a) =>
      a.deadline
        ? [
            {
              id: a.id,
              title: a.company + ' · ' + a.roleTitle,
              date: a.deadline,
              kind: 'application' as const,
            },
          ]
        : [],
    ),
    ...data.interviews.map((i) => ({
      id: i.id,
      title:
        (data.applications.find((a) => a.id === i.applicationId)?.company ??
          '') +
        ' · ' +
        i.round,
      date: i.date,
      kind: 'interview' as const,
      sourceId: i.applicationId,
    })),
    ...data.milestones.flatMap((m) =>
      m.status === 'todo' && m.dueDate
        ? [
            {
              id: m.id,
              title: m.title,
              date: m.dueDate,
              kind: 'milestone' as const,
              sourceId: m.projectId,
            },
          ]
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
  const range = Math.min(Math.max(1, days), diffDays('9999-12-31', today));
  const todayX = width * 0.12;
  const end = addDays(today, range);
  const xAt = (date: string) => {
    const offset = diffDays(date, today);
    return offset < 0
      ? todayX * (1 + Math.max(-7, offset) / 7)
      : todayX + ((width - todayX) * offset) / Math.max(1, range);
  };
  const ordered = events
    .filter(({ date }) => date <= end)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.kind.localeCompare(b.kind) ||
        a.id.localeCompare(b.id),
    );
  const groups: {
    x: number;
    labelX: number;
    lane: number;
    events: AxisEvent[];
  }[] = [];
  for (const event of ordered) {
    const x = xAt(event.date);
    const prior = groups.at(-1);
    if (
      prior &&
      prior.events[0]!.date < today === event.date < today &&
      x - prior.x < 56
    )
      prior.events.push(event);
    else
      groups.push({ x, labelX: x, lane: groups.length % 2, events: [event] });
  }
  const slot = Math.min(108, width / Math.max(1, Math.ceil(groups.length / 2)));
  const labelWidth = Math.min(100, slot);
  for (const lane of [0, 1]) {
    const rows = groups.filter((group) => group.lane === lane);
    let previous = labelWidth / 2 - slot;
    rows.forEach((group, index) => {
      const max = width - labelWidth / 2 - (rows.length - index - 1) * slot;
      group.labelX = Math.max(previous + slot, Math.min(max, group.x));
      previous = group.labelX;
    });
  }
  const ticks: { date: string; x: number; kind: 'week' | 'month' }[] = [];
  // Advance by weeks or months, preserving exact month boundaries in long views.
  const weekStep = 7 * Math.max(1, Math.ceil(range / 112));
  for (let index = weekStep; index <= range; index += weekStep) {
    const date = addDays(today, index);
    if (!date.endsWith('-01')) ticks.push({ date, x: xAt(date), kind: 'week' });
  }
  const monthNumber = (date: string) =>
    Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
  const startMonth = monthNumber(today);
  const endMonth = monthNumber(end);
  const monthStep = Math.max(1, Math.ceil((endMonth - startMonth) / 8));
  for (
    let index = startMonth + monthStep;
    index <= endMonth;
    index += monthStep
  ) {
    const year = String(Math.floor(index / 12)).padStart(4, '0');
    const month = String((index % 12) + 1).padStart(2, '0');
    const date = `${year}-${month}-01`;
    ticks.push({ date, x: xAt(date), kind: 'month' });
  }
  return {
    todayX,
    labelWidth,
    end,
    groups,
    events: ordered,
    ticks: ticks.sort((a, b) => a.x - b.x),
  };
}
