import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEmpty } from '../../src/data/seed/empty.ts';
import {
  claimAxisAnimation,
  createAxisAnimationClaim,
} from '../../src/data/storage/axisSession.ts';
import { addDays, diffDays } from '../../src/domain/dates.ts';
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
  for (const dueDate of [
    '2026-12-01',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
  ])
    assert.equal(
      scoreTask({ ...nonAcademic, dueDate }, data, today)?.deferHint,
      undefined,
    );
  assert.equal(
    scoreTask({ ...nonAcademic, dueDate: '2026-12-13' }, data, today)
      ?.deferHint,
    '考试后再做',
  );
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
  assert.equal(getNextExam(data.courses, today)?.days, 15);
  delete data.courses[0]!.examDate;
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
    { ...template, id: 'largest', estimateMin: Number.MAX_SAFE_INTEGER },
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
    ['earliest', 'short', 'old', 'sameA', 'sameB', 'largest', 'Z', 'none'],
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
  // Phase 4 adds real exam/milestone sources; all phase-3 geometry assertions below remain.
  assert.ok(
    events.every(({ kind }) =>
      ['target', 'task', 'exam', 'milestone'].includes(kind),
    ),
  );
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

test('North Axis keeps overdue groups separate, packs label boxes, and bounds far-future dates', () => {
  const eventDates = [-9, -2, 2, 3, 7, 8, 12, 16, 23];
  const events = eventDates.map((offset, index) => ({
    date: addDays(today, offset),
    kind: 'task' as const,
    id: String(index),
    title: String(offset),
  }));
  const model = buildAxisModel(events, today, 705, 30);
  for (const group of model.groups) {
    assert.ok(
      group.events.every(({ date }) => date < today === group.x < model.todayX),
    );
    assert.ok(group.labelX - model.labelWidth / 2 >= 0);
    assert.ok(group.labelX + model.labelWidth / 2 <= 705);
  }
  for (const lane of [0, 1]) {
    const labels = model.groups.filter((group) => group.lane === lane);
    labels
      .slice(1)
      .forEach(({ labelX }, index) =>
        assert.ok(labelX - labels[index]!.labelX >= model.labelWidth),
      );
  }
  const boundary = buildAxisModel(
    [
      { ...events[0]!, date: today },
      { ...events[1]!, date: addDays(today, 7) },
    ],
    today,
    700,
    77,
  );
  assert.equal(boundary.groups.length, 2);
  assert.equal(boundary.groups[1]!.x - boundary.groups[0]!.x, 56);
  const farDate = '9999-12-31';
  const far = { ...events[0]!, kind: 'target' as const, date: farDate };
  const wide = buildAxisModel([far], today, 1000, diffDays(farDate, today));
  assert.deepEqual(wide.events, [far]);
  assert.equal(wide.groups[0]?.x, 1000);
  assert.ok(wide.ticks.length < 30);
  assert.equal(buildAxisModel([far], '9999-12-15', 1000, 90).end, farDate);
});

test('R-03 creation sorting preserves sub-millisecond precision across ISO offsets', () => {
  const data = createEmpty();
  const seed = fixedWeek().tasks[0]!;
  data.tasks = [
    { ...seed, id: 'a', createdAt: '2026-12-02T12:00:00.001002+08:00' },
    { ...seed, id: 'z', createdAt: '2026-12-02T04:00:00.001001Z' },
    { ...seed, id: 'b', createdAt: '2026-12-02T04:00:00.001002000Z' },
  ];
  assert.deepEqual(
    rankTasks(data, today).map(({ task }) => task.id),
    ['z', 'a', 'b'],
  );
});

test('the axis animation runs once in a session even across reloads and survives blocked storage', () => {
  const keys = new Map<string, string>();
  const session = {
    getItem: (key: string) => keys.get(key) ?? null,
    setItem: (key: string, value: string) => keys.set(key, value),
  };
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { sessionStorage: session },
  });
  try {
    assert.equal(claimAxisAnimation(), true);
    assert.equal(claimAxisAnimation(), false);
    assert.equal(createAxisAnimationClaim(() => session)(), false);
    const blocked = createAxisAnimationClaim(() => {
      throw new Error('blocked');
    });
    assert.equal(blocked(), true);
    assert.equal(blocked(), false);
  } finally {
    Reflect.deleteProperty(globalThis, 'window');
  }
});

test('local task search, skill evidence filters and hour deltas', async () => {
  const { searchTasks } =
    await import('../../src/domain/selectors/taskSearch.ts');
  const { weeklyHours } =
    await import('../../src/domain/selectors/weekStats.ts');
  const { filterSkills } =
    await import('../../src/domain/selectors/evidence.ts');
  const d = fixedWeek();
  d.tasks[0]!.notes = 'SQL Index';
  const filters = {
    status: '',
    association: '',
    area: '',
    due: '',
    sort: 'score',
  };
  assert.deepEqual(
    searchTasks(d, today, filters, ' sql INDEX ', new Map(), null),
    [d.tasks[0]],
  );
  assert.equal(
    searchTasks(d, today, filters, d.tasks[0]!.title, new Map(), null).length,
    1,
  );
  assert.equal(weeklyHours(300, 180)[2], '+2.0 小时（120 分钟）');
  assert.equal(weeklyHours(0, 30)[2], '-0.5 小时（-30 分钟）');
  d.outcomes = [];
  d.skills[0]!.selfLevel = null;
  assert.ok(filterSkills(d, '', '未评估').some(({ s }) => s === d.skills[0]));
  d.skills[0]!.selfLevel = 2;
  assert.ok(
    filterSkills(d, d.skills[0]!.category, '仅自评待补证据').some(
      ({ s }) => s === d.skills[0],
    ),
  );
});
