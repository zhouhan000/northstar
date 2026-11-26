import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEmpty } from '../../src/data/seed/empty.ts';
import { createDemo } from '../../src/data/seed/demo.ts';
import { exportData, previewImport } from '../../src/data/index.ts';
import {
  currentEnvelope,
  createMemoryAdapter,
  createLocalStorageAdapter,
} from '../../src/data/storage/index.ts';
import { seeds } from '../../src/data/seed/index.ts';
import { decodeEnvelope } from '../../src/data/validate.ts';
import { migrateData } from '../../src/data/migrations/index.ts';
import { storageKeys } from '../../src/data/storage/keys.ts';
import { estimateUsage, STORAGE_BUDGET } from '../../src/data/storage/usage.ts';
import type { AppData } from '../../src/domain/types.ts';

const now = new Date('2026-12-01T17:02:00Z');
const demo = () => JSON.parse(JSON.stringify(createDemo(() => now))) as AppData;

test('AT-DATA-01/02, AT-EDGE-02: export metadata, filename and data-only round trip', () => {
  const data = demo();
  data.tasks[0]!.title = '<script>text</script> 🧭\nNext';
  const file = exportData(
    currentEnvelope(data, now.toISOString()),
    new Date('2026-12-01T17:03:00Z'),
    '0.0.0',
  );
  assert.equal(file.filename, 'northstar-export-20261202-0103.json');
  assert.equal(JSON.parse(file.text).appVersion, '0.0.0');
  const imported = previewImport(file.text);
  assert.equal(imported.kind, 'ok');
  assert.deepEqual(imported.envelope.data, data);
  assert.notEqual(imported.preview.exportedAt, imported.envelope.savedAt);
  assert.equal(imported.preview.counts.tasks, 12);
  assert.equal(imported.preview.schemaVersion, 1);
});

test('AT-DATA-03/06: malformed, missing fields, oversized and unsupported versions', () => {
  for (const text of ['{broken', '{}', ' '.repeat(5 * 1024 * 1024 + 1)]) {
    assert.equal(previewImport(text).kind, 'invalid');
  }
  const future = decodeEnvelope({
    app: 'northstar',
    schemaVersion: 2,
    data: {},
  });
  assert.equal(future.kind, 'invalid');
  assert.match(future.issues[0]!.message, /来自更新版本/);
  const old = decodeEnvelope({ app: 'northstar', schemaVersion: 0, data: {} });
  assert.equal(old.kind, 'invalid');
  assert.match(old.issues[0]!.message, /不支持/);
});

test('R-03 rejects duplicate IDs, impossible dates, non-finite numbers and reversed bounds with paths', () => {
  const change: Array<[string, (data: AppData) => void]> = [
    ['tasks[12].id', (data) => data.tasks.push(data.tasks[0]!)],
    [
      'tasks[0].dueDate',
      (data) => {
        data.tasks[0]!.dueDate = '2026-02-30';
      },
    ],
    [
      'tasks[0].dueDate',
      (data) => {
        data.tasks[0]!.dueDate = '2026-13-01';
      },
    ],
    [
      'tasks[0].dueDate',
      (data) => {
        data.tasks[0]!.dueDate = '12/05';
      },
    ],
    [
      'courses[0].credits',
      (data) => {
        data.courses[0]!.credits = Infinity;
      },
    ],
    [
      'courses[0].credits',
      (data) => {
        data.courses[0]!.credits = NaN;
      },
    ],
    [
      'settings.sideWeeklyHours.max',
      (data) => {
        data.settings.sideWeeklyHours.max = 1;
      },
    ],
    [
      'settings.examLeadDays',
      (data) => {
        data.settings.examLeadDays = 0;
      },
    ],
    [
      'settings.timezone',
      (data) => {
        data.settings.timezone = 'Mars/Base';
      },
    ],
  ];
  for (const [path, edit] of change) {
    const data = demo();
    edit(data);
    const decoded = decodeEnvelope(currentEnvelope(data, now.toISOString()));
    assert.equal(decoded.kind, 'invalid', path);
    assert.ok(
      decoded.issues.some((issue) => issue.path === path),
      path,
    );
  }
});

test('AT-EDGE-07: dangling optional references are cleared and counted without mutating input', () => {
  const data = demo();
  data.tasks[0]!.courseId = 'missing';
  data.tasks[0]!.skillIds = ['missing-skill', 'skill_demo_python'];
  data.mistakes[0]!.knowledgePointId = 'kp_demo_2';
  const result = previewImport(
    JSON.stringify(currentEnvelope(data, now.toISOString())),
  );
  assert.equal(result.kind, 'ok');
  assert.equal(result.preview.warnings.length, 3);
  assert.deepEqual(result.envelope.data.tasks[0]?.skillIds, [
    'skill_demo_python',
  ]);
  assert.equal(result.envelope.data.tasks[0]?.courseId, null);
  assert.equal(result.envelope.data.mistakes[0]?.knowledgePointId, null);
  assert.equal(data.tasks[0]?.courseId, 'missing');
});

test('R-03 rejects required dangling relationships including nested skill claims', () => {
  const data = demo();
  data.knowledgePoints[0]!.courseId = 'missing';
  data.milestones[0]!.projectId = 'missing';
  data.outcomes[0]!.skillClaims[0]!.skillId = 'missing';
  const result = decodeEnvelope(currentEnvelope(data, now.toISOString()));
  assert.equal(result.kind, 'invalid');
  assert.deepEqual(
    result.issues.map((issue) => issue.path),
    [
      'knowledgePoints[0].courseId',
      'milestones[0].projectId',
      'outcomes[0].skillClaims[0].skillId',
    ],
  );
});

test('migration framework validates step order and refuses an incomplete chain', () => {
  const steps = [{ from: 0, to: 1, migrate: (data: unknown) => ({ data }) }];
  assert.deepEqual(migrateData(0, 1, 'old', steps), {
    ok: true,
    data: { data: 'old' },
  });
  assert.equal(migrateData(0, 2, 'old', steps).ok, false);
  assert.equal(migrateData(0, 1, 'old', [{ ...steps[0]!, to: 0 }]).ok, false);
  assert.equal(
    migrateData(0, 1, 'old', [
      {
        ...steps[0]!,
        migrate() {
          throw Error();
        },
      },
    ]).ok,
    false,
  );
});

test('AT-DATA-05 estimates owned keys, UTF-16 usage and warning boundary', async () => {
  assert.equal(estimateUsage([[storageKeys.main, null]]).bytes, 0);
  assert.equal(estimateUsage([['a', '汉🧭']]).bytes, 8);
  assert.equal(
    estimateUsage([['a', 'x'.repeat(STORAGE_BUDGET * 0.4)]]).nearLimit,
    true,
  );
  assert.equal(
    estimateUsage([['a', 'x'.repeat(STORAGE_BUDGET * 0.3)]]).nearLimit,
    false,
  );
  const adapter = createMemoryAdapter();
  assert.equal((await adapter.load()).kind, 'empty');
  assert.equal((await adapter.estimateUsage()).kind, 'ok');
});

test('both adapters round trip, isolate backup and corrupt keys, and clear the main key only', async () => {
  const values = new Map<string, string>();
  const local = createLocalStorageAdapter(() => ({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }));
  const data = createEmpty();
  const envelope = currentEnvelope(data, now.toISOString());
  for (const adapter of [local, createMemoryAdapter()]) {
    assert.equal((await adapter.load()).kind, 'empty');
    assert.equal((await adapter.readBackup()).kind, 'empty');
    assert.equal((await adapter.save(envelope)).kind, 'ok');
    assert.equal((await adapter.load()).kind, 'ok');
    assert.equal(
      (
        await adapter.writeBackup({
          reason: 'reset',
          at: now.toISOString(),
          envelope,
        })
      ).kind,
      'ok',
    );
    assert.equal((await adapter.writeCorrupt('{broken')).kind, 'ok');
    assert.equal((await adapter.readBackup()).kind, 'ok');
    assert.equal((await adapter.clear()).kind, 'ok');
    assert.equal((await adapter.load()).kind, 'empty');
    assert.equal((await adapter.readBackup()).kind, 'ok');
  }
  assert.equal(values.get(storageKeys.corrupt), '{broken');
  values.set(storageKeys.main, '{bad');
  values.set(storageKeys.backup, '{bad');
  assert.equal((await local.load()).kind, 'corrupt');
  assert.equal((await local.readBackup()).kind, 'corrupt');
});

test('adapter classifies unavailable, quota and unexpected write errors', async () => {
  const unavailable = createLocalStorageAdapter(() => {
    throw new DOMException('denied', 'SecurityError');
  });
  assert.equal((await unavailable.load()).kind, 'unavailable');
  assert.equal((await unavailable.readBackup()).kind, 'unavailable');
  assert.equal((await unavailable.estimateUsage()).kind, 'unavailable');
  assert.equal((await unavailable.clear()).kind, 'unavailable');
  const envelope = currentEnvelope(createEmpty(), now.toISOString());
  const failing = (error: Error) =>
    createLocalStorageAdapter(() => ({
      getItem: () => null,
      removeItem: () => {},
      setItem: () => {
        throw error;
      },
    }));
  assert.equal(
    (
      await failing(new DOMException('full', 'QuotaExceededError')).save(
        envelope,
      )
    ).kind,
    'quota',
  );
  assert.equal(
    (await failing(new Error('failed')).save(envelope)).kind,
    'error',
  );
});

test('import rejects invalid schema metadata, money, web URLs and nested keys', () => {
  const data = demo();
  const original = currentEnvelope(data, now.toISOString());
  const { savedAt, ...withoutSavedAt } = original;
  assert.equal(decodeEnvelope(withoutSavedAt).kind, 'invalid');
  assert.equal(
    decodeEnvelope({ ...withoutSavedAt, exportedAt: savedAt }).kind,
    'ok',
  );
  assert.equal(decodeEnvelope({ ...original, app: 'other' }).kind, 'invalid');
  assert.equal(previewImport('汉'.repeat(2 * 1024 * 1024)).kind, 'invalid');

  data.projects[0]!.repoUrl = 'javascript:alert(1)';
  assert.equal(decodeEnvelope(original).kind, 'invalid');
  data.projects[0]!.repoUrl = 'https://example.com/project';
  const base = {
    id: 'test',
    createdAt: savedAt,
    updatedAt: savedAt,
    origin: 'user' as const,
  };
  data.orders.push({
    ...base,
    title: '测试记录',
    status: 'inquiry',
    quotedAmount: 300.25,
  });
  assert.equal(decodeEnvelope(original).kind, 'ok');
  for (const value of [NaN, Infinity, -1, Number.MAX_SAFE_INTEGER, 0.001]) {
    data.orders[0]!.quotedAmount = value;
    const invalid = decodeEnvelope(original);
    assert.equal(invalid.kind, 'invalid');
    assert.equal(invalid.issues[0]?.path, 'orders[0].quotedAmount');
  }
  data.orders = [];
  data.weeklyReviews = [
    { ...base, weekStart: '2026-11-30', status: 'draft', nextPriorities: [] },
    {
      ...base,
      id: 'test-2',
      weekStart: '2026-11-30',
      status: 'draft',
      nextPriorities: [],
    },
  ];
  const duplicateWeek = decodeEnvelope(original);
  assert.equal(duplicateWeek.kind, 'invalid');
  assert.equal(duplicateWeek.issues[0]?.path, 'weeklyReviews[1].weekStart');
  data.weeklyReviews.pop();
  const review = data.weeklyReviews[0]!;
  review.nextPriorities = [
    { id: 'priority', text: '一' },
    { id: 'priority', text: '二' },
  ];
  const duplicatePriority = decodeEnvelope(original);
  assert.equal(duplicatePriority.kind, 'invalid');
  assert.equal(
    duplicatePriority.issues[0]?.path,
    'weeklyReviews[0].nextPriorities[1].id',
  );
});

test('deep snapshots are rejected before recursive validation', () => {
  const data = demo();
  const encoded = JSON.stringify(currentEnvelope(data, now.toISOString()));
  const snapshot =
    '{"tasks":' + '['.repeat(6000) + '0' + ']'.repeat(6000) + '}';
  const input = JSON.parse(encoded);
  input.data.weeklyReviews.push({
    id: 'wr_1',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    origin: 'user',
    weekStart: '2026-11-30',
    nextPriorities: [],
    status: 'finalized',
    snapshot: 'placeholder',
  });
  const result = previewImport(
    JSON.stringify(input).replace('"placeholder"', snapshot),
  );
  assert.equal(result.kind, 'invalid');
  assert.equal(result.issues[0]?.path, 'weeklyReviews[0].snapshot');
});

test('invalid backups cannot replace a valid slot and startup rejects a future primary version', async () => {
  const values = new Map<string, string>();
  const adapter = createLocalStorageAdapter(() => ({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  }));
  const entry = {
    reason: 'reset' as const,
    at: now.toISOString(),
    envelope: currentEnvelope(demo(), now.toISOString()),
  };
  assert.equal((await adapter.writeBackup(entry)).kind, 'ok');
  const backup = values.get(storageKeys.backup);
  const future = { ...entry.envelope, schemaVersion: 2 };
  assert.equal(
    (await adapter.writeBackup({ ...entry, envelope: future })).kind,
    'error',
  );
  assert.equal(values.get(storageKeys.backup), backup);
  values.set(storageKeys.main, JSON.stringify(future));
  const loaded = await adapter.load();
  assert.equal(loaded.kind, 'corrupt');
  assert.match(loaded.reason, /来自更新版本/);
  values.set(
    storageKeys.backup,
    JSON.stringify({ ...entry, envelope: future }),
  );
  assert.equal((await adapter.readBackup()).kind, 'corrupt');
});

test('strict validation reports at most five issues and keeps required association paths distinct', () => {
  const data = demo();
  const before = currentEnvelope(data, now.toISOString());
  data.timeLogs[0]!.minutes = 0;
  for (const row of data.tasks) row.dueDate = '2026-06-31';
  const invalid = decodeEnvelope(before);
  assert.equal(invalid.kind, 'invalid');
  assert.equal(invalid.issues.length, 5);
  assert.equal(invalid.issues[0]?.path, 'tasks[0].dueDate');
});

test('public seed modes return independently owned valid snapshots', () => {
  for (const mode of Object.values(seeds)) {
    const data = mode(() => now);
    assert.equal(
      decodeEnvelope(currentEnvelope(data, now.toISOString())).kind,
      'ok',
    );
    const independent = mode(() => now);
    data.settings.cities.push('测试');
    assert.notDeepEqual(independent.settings.cities, data.settings.cities);
  }
});
