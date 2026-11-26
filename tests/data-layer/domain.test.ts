import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays,
  diffDays,
  formatCountdown,
  isInRange,
  nextDayDelay,
  toDateString,
  weekRange,
  weekStart,
} from '../../src/domain/dates.ts';
import { createId } from '../../src/domain/ids.ts';
import { appDataSchema } from '../../src/domain/index.ts';
import { createEmpty } from '../../src/data/seed/empty.ts';
import { createStarter } from '../../src/data/seed/starter.ts';
import { createDemo } from '../../src/data/seed/demo.ts';
import type { Clock } from '../../src/domain/clock.ts';

const clock: Clock = () => new Date('2026-12-02T04:00:00Z');
const id = createId(() => '00000000-0000-4000-a000-000000000000');

test('§6.1 fixed week and day difference, leap dates and year boundary', () => {
  assert.equal(weekStart('2026-12-02', 1), '2026-11-30');
  assert.deepEqual(weekRange('2026-12-02', 1), ['2026-11-30', '2026-12-06']);
  assert.equal(weekStart('2026-12-06', 1), '2026-11-30');
  assert.equal(weekStart('2026-12-07', 1), '2026-12-07');
  assert.equal(weekStart('2026-12-06', 0), '2026-12-06');
  assert.equal(diffDays('2026-12-12', '2026-12-02'), 10);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.throws(() => addDays('2026-02-30', 1));
  assert.equal(isInRange('2026-12-06', '2026-11-30', '2026-12-06'), true);
  assert.equal(isInRange('2026-12-07', '2026-11-30', '2026-12-06'), false);
  assert.equal(formatCountdown('2026-12-12', '2026-12-11'), '1 天');
  assert.equal(formatCountdown('2026-12-12', '2026-12-12'), '今天');
  assert.equal(formatCountdown('2026-12-12', '2026-12-13'), '已结束');
});

test('calendar date and midnight use the configured zone across DST', () => {
  assert.equal(
    toDateString(new Date('2026-12-01T18:00:00Z'), 'Asia/Shanghai'),
    '2026-12-02',
  );
  assert.equal(
    nextDayDelay(new Date('2026-03-08T05:00:00Z'), 'America/New_York'),
    23 * 3600000,
  );
  assert.equal(
    nextDayDelay(new Date('2026-11-01T04:00:00Z'), 'America/New_York'),
    25 * 3600000,
  );
  assert.equal(id('task'), 'task_00000000-0000-4000-a000-000000000000');
  assert.match(createId()('note'), /^note_[0-9a-f-]{36}$/);
});

test('Starter, Demo and Empty honor seed counts, labels and no invented income', () => {
  const empty = createEmpty();
  const starter = createStarter(clock);
  const demo = createDemo(clock);
  for (const [mode, data] of [
    ['seed', starter],
    ['demo', demo],
    ['empty', empty],
  ] as const) {
    assert.equal(appDataSchema.safeParse(data).success, true);
    assert.equal(data.orders.length, 0);
    assert.equal(
      data.outcomes.some((row) => row.kind === 'income' || row.kind === 'exam'),
      false,
    );
    assert.equal(
      data.timeLogs.some((row) => row.category === 'income'),
      false,
    );
    for (const rows of Object.values(data).filter(Array.isArray)) {
      assert.ok(rows.every((row: { origin: string }) => row.origin === mode));
    }
  }
  assert.deepEqual(
    [
      starter.goals.length,
      starter.projects.length,
      starter.skills.length,
      starter.incomeDirections.length,
    ],
    [5, 3, 19, 3],
  );
  assert.deepEqual(
    starter.roles.map((role) => role.requirements.length),
    [12, 10],
  );
  assert.ok(
    starter.roles
      .flatMap((role) => role.requirements)
      .every((row) => row.sourceNote?.includes('非实时招聘数据')),
  );
  assert.ok(starter.skills.every((skill) => skill.selfLevel === null));
  assert.deepEqual(
    [
      starter.courses.length,
      starter.tasks.length,
      starter.outcomes.length,
      starter.applications.length,
    ],
    [0, 0, 0, 0],
  );
  assert.equal(
    starter.projects.every((project) => project.repoUrl === undefined),
    true,
  );
  assert.equal(
    starter.goals.find((goal) => goal.area === 'career')?.targetDate,
    '2027-03-01',
  );
  assert.deepEqual(
    [
      demo.courses.length,
      demo.tasks.length,
      demo.knowledgePoints.length,
      demo.mistakes.length,
      demo.milestones.length,
      demo.outcomes.length,
      demo.applications.length,
    ],
    [3, 12, 6, 3, 2, 2, 1],
  );
  assert.equal(demo.courses[0]?.examDate, '2026-12-12');
  assert.ok(demo.tasks.every((task) => task.title.startsWith('[演示]')));
  assert.equal(demo.applications[0]?.status, 'planned');
  assert.ok(
    Object.values(empty)
      .filter(Array.isArray)
      .every((rows) => rows.length === 0),
  );
});

test('browsers without randomUUID can still generate an RFC 4122 v4 id', () => {
  const original = Object.getOwnPropertyDescriptor(crypto, 'randomUUID');
  Object.defineProperty(crypto, 'randomUUID', {
    configurable: true,
    value: undefined,
  });
  try {
    assert.match(
      createId()('task'),
      /^task_[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
    );
  } finally {
    if (original) Object.defineProperty(crypto, 'randomUUID', original);
    else Reflect.deleteProperty(crypto, 'randomUUID');
  }
});
