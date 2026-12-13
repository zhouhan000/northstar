import test from 'node:test';
import assert from 'node:assert/strict';
import { fixedWeek, record } from '../../src/test/fixtures.ts';
import { weekStats, historyWeeks } from '../../src/domain/selectors/review.ts';
import {
  writeReview,
  addPriority,
  convertPriorityToTask,
  finalizeWeek,
  removePriority,
} from '../../src/store/commands/review.ts';
const week = '2026-11-30';
let n = 0;
const ctx = {
  clock: () => new Date('2026-12-02T04:00Z'),
  newId: (prefix: string) => prefix + n++,
};
test('FR-WR-01/05 BR-09 actual completion dates, calendar weeks and amounts', () => {
  const d = fixedWeek(),
    s = weekStats(d, week);
  assert.deepEqual(s.completed, ['完成笔记', '完成复盘']);
  assert.deepEqual(s.time, {
    academic: 90,
    tech: 60,
    income: 300,
    career: 0,
    other: 0,
  });
  assert.equal(
    Object.values(s.previous).reduce((a, b) => a + b),
    0,
  );
  assert.deepEqual(s.outcomes, []);
  d.milestones[0]!.doneAt = '2026-11-29T16:00:00Z';
  d.milestones[0]!.status = 'done';
  d.tasks[4]!.projectId = 'P1';
  d.skillChanges.push({
    ...record('sc'),
    date: week,
    from: 2,
    to: 3,
    skillId: 'S1',
  });
  d.orders.push({
    ...record('o'),
    title: '测试',
    status: 'paid',
    receivedAmount: 30,
    receivedOn: '2026-12-06',
  });
  d.outcomes.push({
    ...record('out'),
    date: week,
    title: '样例',
    kind: 'feature',
    skillClaims: [],
  });
  const m = weekStats(d, week);
  assert.deepEqual(m.projects, [
    { name: 'competition-hub', tasks: 1, milestones: 1 },
  ]);
  assert.equal(m.income, 30);
  assert.equal(m.changes[0]?.name, 'FastAPI');
  assert.equal(m.outcomes[0], '样例');
  assert.ok(historyWeeks(d).includes(week));
});
test('FR-WR-02/03/04 limit, conversion atomicity, finalized snapshots immutable to later edits', () => {
  let d = fixedWeek();
  const apply = (cmd: ReturnType<typeof writeReview>) => {
    const r = cmd(d, ctx);
    assert.ok(r.kind === 'ok');
    d = r.data;
  };
  apply(writeReview(week, { wins: '原文' }));
  apply(addPriority(week, '', 'T6'));
  apply(addPriority(week, '学习'));
  apply(addPriority(week, '复习'));
  assert.equal(addPriority(week, '第四项')(d, ctx).kind, 'invalid');
  const id = d.weeklyReviews[0]!.nextPriorities[1]!.id;
  apply(convertPriorityToTask(week, id));
  assert.equal(
    d.weeklyReviews[0]!.nextPriorities[1]?.taskId,
    d.tasks.at(-1)?.id,
  );
  assert.equal(convertPriorityToTask(week, id)(d, ctx).kind, 'invalid');
  apply(removePriority(week, id));
  assert.equal(d.tasks.at(-1)?.title, '学习');
  apply(finalizeWeek(week));
  const original = structuredClone(d.weeklyReviews[0]!.snapshot);
  d.tasks[4]!.title = '后续修改';
  apply(writeReview(week, { wins: '新版' }));
  assert.deepEqual(d.weeklyReviews[0]!.snapshot, original);
  assert.equal(finalizeWeek(week)(d, ctx).kind, 'invalid');
  assert.equal(d.weeklyReviews[0]?.wins, '新版');
});

test('FR-WR-04/05 protect week boundaries, future drafts and historical data', () => {
  const d = fixedWeek();
  d.timeLogs[0]!.date = '0000-01-01';
  assert.ok(historyWeeks(d).every((w) => w.length === 10 && w >= '0001-01-08'));
  assert.equal(finalizeWeek('2026-12-07')(d, ctx).kind, 'invalid');
  assert.equal(
    writeReview('2026-12-01', { wins: 'x' })(d, ctx).kind,
    'invalid',
  );
  const a = writeReview('2026-12-07', { wins: 'x' })(d, ctx);
  assert.ok(a.kind === 'ok');
  a.data.settings.weekStartsOn = 0;
  assert.equal(
    writeReview('2026-12-07', { wins: 'y' })(a.data, ctx).kind,
    'ok',
  );
});
