import test from 'node:test';
import assert from 'node:assert/strict';
import { fixedWeek, record, today } from '../../src/test/fixtures.ts';
import {
  roleMatch,
  incomeMonthStats,
  bandPosition,
  impactText,
} from '../../src/domain/selectors/pathways.ts';
import {
  saveSkill,
  convertIdeaToToolProject,
  createTaskFromGap,
} from '../../src/store/commands/pathways.ts';
import { removeEntity } from '../../src/store/commands/index.ts';
import { buildTimelineEvents } from '../../src/domain/selectors/timeline.ts';
let seq = 0;
const ctx = {
  clock: () => new Date('2026-12-02T04:00Z'),
  newId: (prefix: string) => prefix + seq++,
};
test('FR-CA-01–07/11 BR-05/06 FX-A, skill history and repeat action', () => {
  const d = fixedWeek(),
    r = d.roles[0]!;
  assert.equal(roleMatch(d, r).self, null);
  for (const [i, name] of ['Python', 'SQL', 'Docker'].entries()) {
    const id = 'S' + (i + 2);
    d.skills.push({
      ...record(id),
      name,
      category: 'other',
      selfLevel: [3, 2, null][i]!,
    });
    r.requirements.push({
      id,
      skillId: id,
      origin: 'user',
      requiredLevel: i ? 2 : 3,
      importance: i === 0 ? 'must' : i === 1 ? 'important' : 'bonus',
    });
  }
  for (const [id, level] of [
    ['S1', 2],
    ['S2', 3],
  ] as const)
    d.outcomes.push({
      ...record(id),
      kind: 'feature',
      date: today,
      title: id,
      skillClaims: [{ skillId: id, level }],
    });
  const m = roleMatch(d, r);
  assert.deepEqual([m.evidence, m.self, m.count], [56, 89, 2]);
  assert.deepEqual(
    m.gaps.map((g) => g.name),
    ['SQL', 'FastAPI', 'Docker'],
  );
  const s = saveSkill(
    { name: 'SQL', category: 'data', selfLevel: 3 },
    'S3',
    '核对',
  )(d, ctx);
  assert.ok(s.kind === 'ok');
  assert.deepEqual(
    s.data.skillChanges.map((x) => [x.from, x.to, x.date]),
    [[2, 3, today]],
  );
  const a = createTaskFromGap('S3')(s.data, ctx);
  assert.ok(a.kind === 'ok');
  assert.equal(createTaskFromGap('S3')(a.data, ctx).kind, 'invalid');
  assert.match(impactText(a.data, 'skills', 'S3'), /自评/);
  a.data.tasks.at(-1)!.area = 'tech';
  assert.equal(createTaskFromGap('S3')(a.data, ctx).kind, 'invalid');
  a.data.timeLogs[0]!.taskId = a.data.tasks.at(-1)!.id;
  assert.match(impactText(a.data, 'skills', 'S3', true), /工时 1/);
  const del = removeEntity('skills', 'S3', { confirmedSkillHistory: true })(
    a.data,
    ctx,
  );
  assert.ok(del.kind === 'ok');
  assert.equal(del.data.skillChanges.length, 0);
  assert.deepEqual(del.data.tasks.at(-1)?.skillIds, []);
});
test('FR-IN-01–07 BR-07 calendar, bands, conversion and linked orders', () => {
  const d = fixedWeek();
  assert.equal(incomeMonthStats(d, today).rate, null);
  d.orders = [
    {
      ...record('A'),
      title: 'A',
      status: 'paid',
      receivedOn: today,
      receivedAmount: 300,
    },
    {
      ...record('B'),
      title: 'B',
      status: 'paid',
      receivedOn: '2026-11-30',
      receivedAmount: 400,
    },
    {
      ...record('C'),
      title: 'C',
      status: 'quoted',
      receivedOn: today,
      receivedAmount: 500,
    },
  ];
  const m = incomeMonthStats(d, today);
  assert.deepEqual([m.total, m.hours, m.week, m.rate], [300, 5, 5, 60]);
  assert.deepEqual(
    [299, 300, 1000, 1001].map((v) => bandPosition(v, { min: 300, max: 1000 })),
    ['低于区间', '在区间内', '在区间内', '高于区间'],
  );
  d.timeLogs = [];
  assert.equal(incomeMonthStats(d, today).rate, null);
  d.incomeDirections.push({ ...record('D'), name: 'D', status: 'idea' });
  d.incomeIdeas.push({
    ...record('I'),
    title: 'I',
    status: 'new',
    directionId: 'D',
  });
  assert.equal(
    convertIdeaToToolProject('I')({ ...d, incomeDirections: [] }, ctx).kind,
    'invalid',
  );
  const a = convertIdeaToToolProject('I')(d, ctx);
  assert.ok(a.kind === 'ok');
  assert.equal(a.data.projects.at(-1)?.directionId, 'D');
  assert.equal(a.data.incomeIdeas[0]?.status, 'building');
  assert.equal(convertIdeaToToolProject('I')(a.data, ctx).kind, 'invalid');
  assert.match(impactText(a.data, 'incomeDirections', 'D'), /项目/);
  assert.match(impactText(d, 'orders', 'A'), /工时/);
});
test('FR-CA-08–10 application and interview axis and cascade', () => {
  const d = fixedWeek();
  d.applications.push({
    ...record('A'),
    company: 'A',
    roleTitle: '开发',
    status: 'planned',
    deadline: today,
  });
  d.interviews.push({
    ...record('I'),
    applicationId: 'A',
    round: '初试',
    date: today,
    result: 'pending',
    format: 'online',
  });
  assert.deepEqual(
    buildTimelineEvents(d)
      .filter((e) => ['application', 'interview'].includes(e.kind))
      .map((e) => e.id),
    ['A', 'I'],
  );
  assert.match(impactText(d, 'applications', 'A'), /1/);
  assert.match(impactText(d, 'roles', 'R1'), /投递/);
  assert.ok(impactText(d, 'interviews', 'I'));
  const a = removeEntity('applications', 'A')(d, ctx);
  assert.ok(a.kind === 'ok');
  assert.equal(a.data.interviews.length, 0);
});
