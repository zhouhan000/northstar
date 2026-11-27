import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEmpty } from '../../src/data/seed/empty.ts';
import { createStarter } from '../../src/data/seed/starter.ts';
import {
  projectProgress,
  projectsModel,
} from '../../src/domain/selectors/projects.ts';
import {
  skillEvidenceLevel,
  skillEvidence,
} from '../../src/domain/selectors/evidence.ts';
import {
  addOutcome,
  saveOutcome,
  saveMilestone,
} from '../../src/store/commands/projects.ts';
import { removeEntity } from '../../src/store/commands/index.ts';
import { removalImpact } from '../../src/domain/selectors/removal.ts';
import { fixedWeek, record, today } from '../../src/test/fixtures.ts';

function ctx() {
  let n = 0;
  return {
    clock: () => new Date('2026-12-02T04:00:00Z'),
    newId: (prefix: string) => `${prefix}_test_${++n}`,
  };
}

test('FR-PR-03/06 AT-PRJ-03/06 progress uses real records and date sources, not arbitrary edits', () => {
  const data = fixedWeek();
  assert.equal(projectProgress(data, 'P1').recentActivity, undefined);
  assert.equal(projectProgress(data, 'P1').nextMilestone?.id, 'M1');
  assert.deepEqual(projectProgress(data, 'P1').taskCount, {
    done: 0,
    total: 2,
  });
  const result = saveMilestone(
    { projectId: 'P1', title: '交付', status: 'done' },
    undefined,
  )(data, ctx());
  assert.equal(result.kind, 'ok');
  if (result.kind !== 'ok') return;
  const added = result.data.milestones.at(-1)!;
  assert.equal(added.doneAt, '2026-12-02T04:00:00.000Z');
  assert.deepEqual(projectProgress(result.data, 'P1').milestoneCount, {
    done: 1,
    total: 2,
  });
  const same = saveMilestone(
    { projectId: 'P1', title: '交付（修订）', status: 'done' },
    added.id,
  )(result.data, ctx());
  assert.equal(same.kind, 'ok');
  if (same.kind !== 'ok') return;
  assert.equal(same.data.milestones.at(-1)?.doneAt, added.doneAt);
  const reopen = saveMilestone(
    { projectId: 'P1', title: '交付', status: 'todo' },
    added.id,
  )(same.data, ctx());
  assert.equal(reopen.kind, 'ok');
  if (reopen.kind === 'ok')
    assert.equal(reopen.data.milestones.at(-1)?.doneAt, undefined);
  data.tasks[1]!.status = 'done';
  data.tasks[1]!.completedAt = '2026-11-23T16:00:00Z';
  data.timeLogs.push({
    ...record('LP'),
    projectId: 'P1',
    date: '2026-11-24',
    category: 'tech',
    minutes: 60,
  });
  data.outcomes.push({
    ...record('OP'),
    projectId: 'P1',
    title: '功能',
    kind: 'feature',
    date: '2026-11-25',
    skillClaims: [],
  });
  assert.equal(projectProgress(data, 'P1').recentActivity, '2026-11-25');
  assert.equal(
    projectProgress(createEmpty(), 'none').recentActivity,
    undefined,
  );
  assert.deepEqual(projectProgress(createEmpty(), 'none').milestoneCount, {
    done: 0,
    total: 0,
  });
});

test('BR-04 FR-PR-05 addOutcome returns evidence changes, ignores self-rating, validates atomically', () => {
  const data = fixedWeek();
  assert.equal(skillEvidenceLevel(data, 'S1'), 0);
  assert.equal(skillEvidence(data, 'S1').onlySelf, true);
  const input = {
    title: 'SQL功能交付',
    kind: 'feature' as const,
    date: today,
    projectId: 'P1',
    skillClaims: [{ skillId: 'S1', level: 3 }],
  };
  const commandContext = ctx();
  const result = addOutcome(input)(data, commandContext);
  assert.equal(result.kind, 'ok');
  if (result.kind !== 'ok') return;
  assert.deepEqual(result.evidenceChanges, [
    { skillId: 'S1', before: 0, after: 3 },
  ]);
  assert.equal(skillEvidenceLevel(result.data, 'S1'), 3);
  assert.equal(skillEvidence(result.data, 'S1').onlySelf, false);
  const lower = addOutcome({
    ...input,
    title: '补充证明',
    skillClaims: [{ skillId: 'S1', level: 2 }],
  })(result.data, commandContext);
  assert.equal(lower.kind, 'ok');
  if (lower.kind !== 'ok') return;
  assert.deepEqual(lower.evidenceChanges, []);
  assert.equal(skillEvidenceLevel(lower.data, 'S1'), 3);
  assert.equal(skillEvidence(lower.data, 'S1').outcomes.length, 2);
  const deleted = removeEntity('outcomes', result.data.outcomes[0]!.id)(
    lower.data,
    ctx(),
  );
  assert.equal(deleted.kind, 'ok');
  if (deleted.kind === 'ok')
    assert.equal(skillEvidenceLevel(deleted.data, 'S1'), 2);
  assert.equal(
    addOutcome({ ...input, skillClaims: [{ skillId: 'missing', level: 3 }] })(
      data,
      ctx(),
    ).kind,
    'invalid',
  );
  assert.equal(
    addOutcome({
      ...input,
      skillClaims: [
        { skillId: 'S1', level: 3 },
        { skillId: 'S1', level: 2 },
      ],
    })(data, ctx()).kind,
    'invalid',
  );
  assert.equal(
    addOutcome({ ...input, url: 'javascript:alert(1)' })(data, ctx()).kind,
    'invalid',
  );
  assert.equal(data.outcomes.length, 0);
});

test('BR-08 project deletion retains skill evidence and handles milestone-only tasks with full undo', () => {
  const data = fixedWeek();
  data.tasks[2]!.projectId = null;
  data.tasks[2]!.milestoneId = 'M1';
  data.timeLogs.push({
    ...record('LP'),
    taskId: 'T3',
    date: today,
    minutes: 10,
    category: 'tech',
  });
  const result = addOutcome({
    title: '功能',
    kind: 'feature',
    date: today,
    projectId: 'P1',
    skillClaims: [{ skillId: 'S1', level: 3 }],
  })(data, ctx());
  assert.equal(result.kind, 'ok');
  if (result.kind !== 'ok') return;
  const impact = removalImpact(result.data, 'projects', 'P1', true);
  assert.equal(impact.tasks, 2);
  assert.equal(impact.references.find((r) => r.label === '工时记录')?.count, 1);
  const removed = removeEntity('projects', 'P1', { removeLinkedTasks: true })(
    result.data,
    ctx(),
  );
  assert.equal(removed.kind, 'ok');
  if (removed.kind !== 'ok') return;
  assert.equal(removed.data.milestones.length, 0);
  assert.equal(removed.data.tasks.length, 6);
  assert.equal(removed.data.timeLogs.at(-1)?.taskId, null);
  assert.equal(removed.data.outcomes[0]?.projectId, null);
  assert.equal(skillEvidenceLevel(removed.data, 'S1'), 3);
  assert.deepEqual(removed.restore?.(removed.data), result.data);
});

test('FR-PR-02/07 preconfigured projects remain editable and status filter uses live data', () => {
  const data = createStarter();
  assert.equal(projectsModel(data, 'active').length, 3);
  data.projects[0]!.status = 'paused';
  assert.equal(projectsModel(data, 'active').length, 2);
  assert.equal(projectsModel(data, 'all').length, 3);
});

test('BR-04 outcome edits report rises, falls and removed claims without changing self-assessments', () => {
  const data = fixedWeek();
  const fields = {
    title: '可展示功能',
    kind: 'feature' as const,
    date: today,
    projectId: 'P1',
    skillClaims: [{ skillId: 'S1', level: 2 }],
  };
  const context = ctx();
  const added = addOutcome(fields)(data, context);
  assert.equal(added.kind, 'ok');
  if (added.kind !== 'ok') return;
  const id = added.data.outcomes[0]!.id;
  const raised = saveOutcome(
    { ...fields, skillClaims: [{ skillId: 'S1', level: 4 }] },
    id,
  )(added.data, context);
  assert.equal(raised.kind, 'ok');
  if (raised.kind !== 'ok') return;
  assert.deepEqual(raised.evidenceChanges, [
    { skillId: 'S1', before: 2, after: 4 },
  ]);
  const lowered = saveOutcome(fields, id)(raised.data, context);
  assert.equal(lowered.kind, 'ok');
  if (lowered.kind !== 'ok') return;
  assert.deepEqual(lowered.evidenceChanges, [
    { skillId: 'S1', before: 4, after: 2 },
  ]);
  const cleared = saveOutcome({ ...fields, skillClaims: [] }, id)(
    lowered.data,
    context,
  );
  assert.equal(cleared.kind, 'ok');
  if (cleared.kind !== 'ok') return;
  assert.deepEqual(cleared.evidenceChanges, [
    { skillId: 'S1', before: 2, after: 0 },
  ]);
  assert.equal(cleared.data.skills[0]?.selfLevel, 3);
  assert.equal(data.outcomes.length, 0);
  assert.equal(saveOutcome(fields, 'missing')(data, context).kind, 'invalid');
});

test('BR-08 milestone deletion preview and inverse agree for retained tasks and optional task cascade', () => {
  const data = fixedWeek();
  data.tasks[2]!.milestoneId = 'M1';
  assert.equal(removalImpact(data, 'milestones', 'M1').tasks, 1);
  const result = removeEntity('milestones', 'M1')(data, ctx());
  assert.equal(result.kind, 'ok');
  if (result.kind !== 'ok') return;
  assert.equal(result.data.tasks[2]?.milestoneId, null);
  assert.equal(result.data.tasks[2]?.projectId, 'P1');
  assert.deepEqual(result.restore?.(result.data), data);
  const cascade = removeEntity('milestones', 'M1', { removeLinkedTasks: true })(
    data,
    ctx(),
  );
  assert.equal(cascade.kind, 'ok');
  if (cascade.kind === 'ok') assert.equal(cascade.data.tasks.length, 7);
});
