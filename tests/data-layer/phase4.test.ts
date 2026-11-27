import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEmpty } from '../../src/data/seed/empty.ts';
import { formatCountdown, toDateString } from '../../src/domain/dates.ts';
import {
  academicModel,
  courseProgress,
} from '../../src/domain/selectors/academic.ts';
import { removalImpact } from '../../src/domain/selectors/removal.ts';
import { examModeState } from '../../src/domain/selectors/exams.ts';
import { scoreTask } from '../../src/domain/selectors/priority.ts';
import {
  addReviewTasks,
  reviewMistake,
} from '../../src/store/commands/academic.ts';
import { removeEntity } from '../../src/store/commands/index.ts';
import { fixedWeek, record, today } from '../../src/test/fixtures.ts';

const context = () => {
  let sequence = 0;
  return {
    clock: () => new Date('2026-12-02T16:05:00Z'),
    newId: (prefix: string) => `${prefix}_p4_${++sequence}`,
  };
};

test('FR-AC-03 / AT-ACA-03 batch is atomic, trims blank lines and preserves course association', () => {
  const data = fixedWeek();
  const result = addReviewTasks('C1', ' 第一章\n第二章\n\n第三章\n第四章 ')(
    data,
    context(),
  );
  assert.equal(result.kind, 'ok');
  if (result.kind !== 'ok') return;
  const added = result.data.tasks.slice(data.tasks.length);
  assert.equal(added.length, 4);
  assert.ok(
    added.every(
      (t) =>
        t.kind === 'review' && t.courseId === 'C1' && t.area === 'academic',
    ),
  );
  assert.equal(added[0]?.title, '第一章');
  assert.equal(new Set(added.map((t) => t.id)).size, 4);
  assert.equal(
    addReviewTasks('missing', '复习')(data, context()).kind,
    'invalid',
  );
  assert.equal(addReviewTasks('C1', '\n \n')(data, context()).kind, 'invalid');
  assert.equal(data.tasks.length, 8);
});

test('FR-AC-04/07 / AT-ACA-04/07 mastery distinguishes null and zero without invented percentages', () => {
  const data = fixedWeek();
  data.knowledgePoints = [null, 0, 1, 2, 3].map((mastery, i) => ({
    ...record(`K${i}`),
    courseId: 'C1',
    title: `知识点${i}`,
    chapter: i < 2 ? '第一章' : undefined,
    mastery,
  }));
  data.mistakes = [
    {
      ...record('E1'),
      courseId: 'C1',
      question: '题目',
      cause: 'concept',
      status: 'open',
      reviewCount: 0,
    },
  ];
  const progress = courseProgress(data, 'C1');
  assert.deepEqual(progress.review, { done: 0, total: 1 });
  assert.deepEqual(
    progress.mastery.map((x) => [x.label, x.count]),
    [
      ['未评估', 1],
      ['不会', 1],
      ['模糊', 1],
      ['基本掌握', 1],
      ['熟练', 1],
    ],
  );
  assert.equal(progress.openMistakes, 1);
  assert.deepEqual(
    progress.points.map((x) => x.mastery),
    [null, 0, 1, 2, 3],
  );
  assert.deepEqual(courseProgress(createEmpty(), 'none').review, {
    done: 0,
    total: 0,
  });
  data.tasks[0]!.status = 'dropped';
  assert.equal(courseProgress(data, 'C1').review.total, 0);
});

test('FR-AC-05 / AT-ACA-05 review increments once and uses settings timezone', () => {
  const data = fixedWeek();
  data.mistakes = [
    {
      ...record('E1'),
      courseId: 'C1',
      question: '题目',
      cause: 'memory',
      status: 'open',
      reviewCount: 0,
    },
  ];
  const result = reviewMistake('E1')(data, context());
  assert.equal(result.kind, 'ok');
  if (result.kind !== 'ok') return;
  assert.equal(result.data.mistakes[0]?.reviewCount, 1);
  assert.equal(result.data.mistakes[0]?.lastReviewedOn, '2026-12-03');
  assert.equal(result.data.mistakes[0]?.status, 'open');
  assert.equal(reviewMistake('missing')(data, context()).kind, 'invalid');
});

test('FR-AC-02/06 BR-02 / countdown, threshold, manual modes, multiple exams and timezone boundaries', () => {
  const data = fixedWeek();
  assert.deepEqual(
    ['2026-12-11', '2026-12-12', '2026-12-13'].map((day) =>
      formatCountdown('2026-12-12', day),
    ),
    ['1 天', '今天', '已结束'],
  );
  data.courses.push({
    ...record('C2'),
    name: '线性代数',
    status: 'active',
    examDate: '2027-03-01',
  });
  assert.deepEqual(
    academicModel(data, today, true).courses.map((c) => c.course.id),
    ['C1'],
  );
  assert.equal(academicModel(data, today, false).courses.length, 2);
  for (const [day, active] of [
    ['2026-11-27', false],
    ['2026-11-28', true],
    ['2026-12-12', true],
    ['2026-12-13', false],
  ] as const)
    assert.equal(examModeState(data, day).active, active);
  data.settings.examMode = 'off';
  assert.equal(examModeState(data, today).active, false);
  data.settings.examMode = 'on';
  assert.equal(examModeState(createEmptyWithMode(), today).reason, 'manual');
  const instant = new Date('2026-12-11T16:00:00Z');
  assert.equal(
    formatCountdown('2026-12-12', toDateString(instant, 'Asia/Shanghai')),
    '今天',
  );
  assert.equal(
    formatCountdown('2026-12-12', toDateString(instant, 'America/Los_Angeles')),
    '1 天',
  );
  data.settings.examMode = 'auto';
  data.settings.examLeadDays = 9;
  assert.equal(examModeState(data, today).active, false);
  assert.equal(scoreTask(data.tasks[2]!, data, today)?.score, 25);
  data.settings.examLeadDays = 10;
  assert.equal(examModeState(data, today).active, true);
  assert.equal(scoreTask(data.tasks[2]!, data, today)?.score, 0);
});
function createEmptyWithMode() {
  const data = createEmpty();
  data.settings.examMode = 'on';
  return data;
}

test('BR-08 / AT-ACA-01 deletion preview agrees with cascade and preserves evidence and references on undo', () => {
  const data = fixedWeek();
  data.knowledgePoints = [
    { ...record('K1'), courseId: 'C1', title: '集合', mastery: null },
  ];
  data.mistakes = [
    {
      ...record('E1'),
      courseId: 'C1',
      knowledgePointId: 'K1',
      question: '集合题',
      cause: 'concept',
      status: 'open',
      reviewCount: 0,
    },
  ];
  data.outcomes = [
    {
      ...record('O1'),
      title: '试验成果',
      kind: 'exam',
      date: today,
      courseId: 'C1',
      skillClaims: [],
    },
  ];
  const impact = removalImpact(data, 'courses', 'C1');
  assert.deepEqual(impact.cascade, [
    { label: '知识点', count: 1 },
    { label: '错题', count: 1 },
  ]);
  assert.equal(impact.tasks, 2);
  const result = removeEntity('courses', 'C1')(data, context());
  assert.equal(result.kind, 'ok');
  if (result.kind !== 'ok') return;
  assert.equal(result.data.knowledgePoints.length, 0);
  assert.equal(result.data.mistakes.length, 0);
  assert.equal(result.data.tasks.length, data.tasks.length);
  assert.equal(result.data.outcomes.length, 1);
  assert.equal(result.data.outcomes[0]?.courseId, null);
  assert.deepEqual(result.restore?.(result.data), data);
  const cascade = removeEntity('courses', 'C1', { removeLinkedTasks: true })(
    data,
    context(),
  );
  assert.equal(cascade.kind, 'ok');
  if (cascade.kind === 'ok') assert.equal(cascade.data.tasks.length, 6);
});
