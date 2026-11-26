import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEmpty } from '../../src/data/seed/empty.ts';
import {
  buildAxisModel,
  buildTimelineEvents,
  nextTarget,
} from '../../src/domain/selectors/timeline.ts';
import {
  examModeState,
  getNextExam,
} from '../../src/domain/selectors/exams.ts';
import {
  getTodayFocus,
  rankTasks,
  scoreTask,
  taskArea,
} from '../../src/domain/selectors/priority.ts';
import {
  weekCompletion,
  weekTime,
  taskTimeCategory,
} from '../../src/domain/selectors/weekStats.ts';
import { overviewModel } from '../../src/domain/selectors/overview.ts';
import { onboardingChecklist } from '../../src/domain/selectors/checklist.ts';
import { fixedWeek, record, today } from '../../src/test/fixtures.ts';

test('§6.1 and AT-OV-02 fixed calculation and repeatable focus', () => {
  const data = fixedWeek();
  const scores = rankTasks(data, today);
  assert.deepEqual(
    scores.map(({ task, score }) => [task.id, score]),
    [
      ['T4', 160],
      ['T1', 101],
      ['T2', 100],
      ['T6', 70],
      ['T3', 0],
    ],
  );
  assert.deepEqual(
    getTodayFocus(scores).map(({ task }) => task.id),
    ['T4', 'T1', 'T2', 'T6'],
  );
  assert.deepEqual(
    scores[1]?.reasons.map(({ label, points }) => [label, points]),
    [
      ['3 天后截止', 40],
      ['优先级 中', 15],
      ['考试在 10 天后（考试期）', 46],
    ],
  );
  assert.deepEqual(overviewModel(data, today), overviewModel(data, today));
});

test('R-03 bound exams, urgent exception and score reasons', () => {
  const data = fixedWeek();
  data.settings.examMode = 'on';
  const nonAcademic = { ...data.tasks[1]!, dueDate: '2026-11-01' };
  assert.equal(scoreTask(nonAcademic, data, today)?.score, 150);
  for (const dueDate of ['2026-12-02', '2026-12-03', '2026-12-04']) {
    assert.ok(
      !scoreTask({ ...nonAcademic, dueDate }, data, today)?.reasons.some(
        ({ points }) => points === -25,
      ),
    );
  }
  assert.equal(
    scoreTask({ ...nonAcademic, dueDate: undefined }, data, today)?.score,
    10,
  );
  for (const [date, extra] of [
    ['2026-12-01', 0],
    ['2026-12-02', 60],
    ['2026-12-16', 40],
    ['2026-12-17', 0],
  ] as const) {
    data.courses[0]!.examDate = date;
    assert.equal(scoreTask(data.tasks[0]!, data, today)?.score, 55 + extra);
  }
  data.settings.examMode = 'off';
  assert.equal(examModeState(data, today).active, false);
  data.settings.examMode = 'auto';
  assert.equal(examModeState(data, today).active, false);
  data.settings.examLeadDays = 20;
  assert.equal(examModeState(data, today).active, true);
  assert.equal(getNextExam(data.courses, today)?.days, 15);
  data.courses[0]!.status = 'archived';
  assert.equal(getNextExam(data.courses, today), undefined);
  data.settings.examMode = 'on';
  assert.equal(examModeState(data, today).reason, 'manual');
  const scored = scoreTask(
    { ...data.tasks[0]!, goalId: 'G1', milestoneId: 'M1' },
    data,
    '2026-12-09',
  );
  assert.ok(scored?.reasons.some(({ points }) => points === 5));
  assert.ok(scored?.reasons.some(({ points }) => points === 10));
  assert.equal(scoreTask(data.tasks[4]!, data, today), undefined);
  data.settings.examMode = 'off';
  for (const [dueDate, expected] of [
    ['2026-12-08', 31],
    ['2026-12-09', 28],
    ['2026-12-10', 10],
  ] as const) {
    assert.equal(
      scoreTask({ ...nonAcademic, dueDate, priority: 3 }, data, today)?.score,
      expected,
    );
  }
});

test('R-03 stable ties: date, known estimate, created timestamp, ID', () => {
  const data = createEmpty();
  const template = {
    ...fixedWeek().tasks[1]!,
    dueDate: '2027-01-01',
    projectId: undefined,
  };
  data.tasks = [
    { ...template, id: 'Z' },
    { ...template, id: 'sameB', estimateMin: 20 },
    { ...template, id: 'sameA', estimateMin: 20 },
    { ...template, id: 'earliest', dueDate: '2026-12-22' },
    {
      ...template,
      id: 'old',
      estimateMin: 20,
      createdAt: '2025-01-01T00:00:00Z',
    },
    { ...template, id: 'short', estimateMin: 5 },
    { ...template, id: 'none', dueDate: undefined },
  ];
  assert.deepEqual(
    rankTasks(data, today).map(({ task }) => task.id),
    ['earliest', 'short', 'old', 'sameA', 'sameB', 'Z', 'none'],
  );
});

test('AT-OV-03 and AT-TIME-01 week boundaries and real totals', () => {
  const data = fixedWeek();
  const week = weekCompletion(data, today);
  assert.deepEqual(week.taskIds, ['T1', 'T2', 'T4', 'T5', 'T6', 'T7']);
  assert.equal(week.completed, 2);
  assert.deepEqual(
    week.days.map((day) => day.completed),
    [1, 1, 0, 0, 0, 0, 0],
  );
  assert.equal(weekTime(data, today).byCategory.income, 300);
  data.timeLogs.push({
    ...record('new'),
    date: today,
    minutes: 60,
    category: 'income',
  });
  assert.equal(weekTime(data, today).byCategory.income, 360);
  assert.equal(taskTimeCategory(data.tasks[0], data), 'academic');
  assert.equal(taskTimeCategory(undefined, data), 'other');
  assert.equal(taskArea(data.tasks[1]!, data), 'tech');
  assert.equal(taskArea({ ...data.tasks[5]!, goalId: 'G1' }, data), 'career');
  assert.equal(taskArea({ ...data.tasks[1]!, area: 'income' }, data), 'income');
  data.projects[0]!.kind = 'tool';
  assert.equal(taskTimeCategory(data.tasks[1], data), 'income');
  const atMidnight = {
    ...data.tasks[4]!,
    dueDate: undefined,
    completedAt: '2026-11-29T17:00:00Z',
  };
  data.tasks = [atMidnight];
  assert.equal(weekCompletion(data, today).days[0]?.completed, 1);
  data.settings.timezone = 'UTC';
  assert.equal(weekCompletion(data, today).taskIds.length, 0);
});

test('AT-OV-09 arithmetic: 30 and 90 day scale, past zone, grouped positions and dates', () => {
  const data = fixedWeek();
  const target = nextTarget(data.goals, today);
  assert.equal(target?.targetDate, '2027-03-01');
  const events = buildTimelineEvents(data);
  assert.ok(events.every(({ kind }) => kind === 'target' || kind === 'task'));
  const first = {
    kind: 'exam' as const,
    id: 'e',
    title: '考试',
    date: '2026-12-12',
  };
  const second = {
    kind: 'milestone' as const,
    id: 'm',
    title: '里程碑',
    date: '2026-12-15',
  };
  const narrow = buildAxisModel([first, second], today, 1000, 30);
  assert.equal(narrow.todayX, 120);
  assert.equal(narrow.groups.length, 2);
  assert.notEqual(narrow.groups[0]?.lane, narrow.groups[1]?.lane);
  const long = buildAxisModel([...events, first, second], today, 1000, 90);
  assert.ok(
    long.groups.some(
      ({ events }) =>
        events.some(({ id }) => id === 'e') &&
        events.some(({ id }) => id === 'm'),
    ),
  );
  assert.equal(long.end, '2027-03-02');
  assert.ok(
    long.groups.some(({ events }) => events.some(({ id }) => id === 'G1')),
  );
  assert.ok(long.ticks.some(({ kind }) => kind === 'month'));
  assert.ok(long.groups.some(({ x }) => x < long.todayX));
  assert.equal(buildAxisModel([], '2028-02-28', 1000, 2).end, '2028-03-01');
  assert.equal(buildAxisModel([], today, 100, 0).end, '2026-12-03');
  assert.equal(nextTarget(createEmpty().goals, today), undefined);
});

test('setup checklist and empty statistics derive only from real records', () => {
  const empty = createEmpty();
  assert.deepEqual(onboardingChecklist(empty), {
    courses: false,
    selfReview: false,
    requirements: false,
    export: false,
  });
  assert.equal(overviewModel(empty, today).focus.length, 0);
  const data = fixedWeek();
  data.settings.lastExportedAt = record('x').createdAt;
  assert.deepEqual(onboardingChecklist(data), {
    courses: true,
    selfReview: true,
    requirements: true,
    export: true,
  });
});
