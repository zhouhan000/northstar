import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overviewModel } from '../../src/domain/selectors/overview.ts';
import {
  buildAxisModel,
  buildTimelineEvents,
} from '../../src/domain/selectors/timeline.ts';
import { createEmpty } from '../../src/data/seed/empty.ts';
import { fixedWeek, record, today } from '../../src/test/fixtures.ts';

test('AT-OV-04/05/06/10 true exam, review progress, tech hours/outcomes and active projects', () => {
  const data = fixedWeek();
  data.outcomes = [
    {
      ...record('O1'),
      projectId: 'P1',
      title: '成果甲',
      kind: 'feature',
      date: '2026-11-20',
      skillClaims: [],
    },
    {
      ...record('O2'),
      projectId: 'P1',
      title: '成果乙',
      kind: 'feature',
      date: '2026-11-25',
      skillClaims: [],
    },
  ];
  const model = overviewModel(data, today);
  assert.equal(model.exam.active, true);
  assert.equal(model.nextExam?.course.name, '离散数学');
  assert.equal(model.nextExam?.days, 10);
  assert.deepEqual(model.nextExam?.review, { done: 0, total: 1 });
  assert.equal(model.tech.hours, 1);
  assert.equal(model.tech.outcomes.length, 2);
  assert.equal(model.projects[0]?.nextMilestone?.id, 'M1');
  assert.equal(model.projects[0]?.recentActivity, '2026-11-25');
  data.projects[0]!.status = 'paused';
  assert.equal(overviewModel(data, today).projects.length, 0);
  data.settings.examMode = 'off';
  assert.equal(overviewModel(data, today).exam.active, false);
  const empty = overviewModel(createEmpty(), today);
  assert.equal(empty.nextExam, undefined);
  assert.equal(empty.tech.hours, 0);
  data.outcomes.push({
    ...record('O3'),
    title: '未来成果',
    kind: 'other',
    date: '2027-03-01',
    skillClaims: [],
  });
  assert.equal(overviewModel(data, today).tech.outcomes.length, 2);
});

test('AT-OV-09 phase4 source integration preserves tasks/targets and exact axis geometry', () => {
  const data = fixedWeek();
  const events = buildTimelineEvents(data);
  assert.equal(events.find((e) => e.kind === 'exam')?.id, 'C1');
  assert.equal(events.find((e) => e.kind === 'milestone')?.sourceId, 'P1');
  assert.ok(events.some((e) => e.kind === 'task' && e.id === 'T1'));
  assert.ok(events.some((e) => e.kind === 'target' && e.id === 'G1'));
  assert.ok(
    !events.some((e) => e.kind === 'application' || e.kind === 'interview'),
  );
  const real = events.filter(
    (e) => e.kind === 'exam' || e.kind === 'milestone',
  );
  const narrow = buildAxisModel(real, today, 1000, 30);
  assert.equal(narrow.todayX, 120);
  assert.equal(narrow.groups.length, 2);
  const wide = buildAxisModel(real, today, 1000, 90);
  assert.equal(wide.groups.length, 1);
  assert.equal(wide.groups[0]?.events.length, 2);
  data.milestones[0]!.status = 'done';
  assert.equal(
    buildTimelineEvents(data).filter((e) => e.kind === 'milestone').length,
    0,
  );
});

test('AT-OV-05 technical goals count linked completed work, excluding dropped tasks and unrelated goals', () => {
  const data = fixedWeek();
  data.goals.push({
    ...record('GT'),
    title: 'Python后端',
    area: 'tech',
    status: 'active',
  });
  data.tasks[0]!.goalId = 'GT';
  data.tasks[1]!.goalId = 'GT';
  data.tasks[1]!.status = 'done';
  data.tasks[7]!.goalId = 'GT';
  const model = overviewModel(data, today);
  assert.equal(model.tech.goals.length, 1);
  assert.equal(model.tech.goals[0]?.done, 1);
  assert.equal(model.tech.goals[0]?.total, 2);
  assert.deepEqual(
    model.tech.goals[0]?.tasks.map((t) => t.id),
    ['T1', 'T2'],
  );
  data.goals.at(-1)!.status = 'paused';
  assert.equal(overviewModel(data, today).tech.goals.length, 0);
});
