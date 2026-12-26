import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createLocalStorageAdapter,
  type StorageSource,
} from '@/data/storage/localStorageAdapter';
import { currentEnvelope } from '@/data/storage/envelope';
import { storageKeys } from '@/data/storage/keys';
import { createDemo } from '@/data/seed/demo';
import { previewImport } from '@/data/importExport';
import { STORAGE_BUDGET } from '@/data/storage/usage';
import { createStore } from './store';
import {
  createEntity,
  removeEntity,
  updateEntity,
  updateSettings,
} from './commands';

const date = new Date('2026-12-02T04:00:00Z');
const clock = () => date;
const task = {
  title: '当前任务',
  kind: 'general',
  status: 'todo',
  priority: 2,
  skillIds: [],
} as const;
const taskFields = () => ({ ...task, skillIds: [] });
const incoming = () => currentEnvelope(createDemo(clock), date.toISOString());

function fixture(options?: { corrupt?: boolean; unavailable?: boolean }) {
  const storage = new Map<string, string>();
  const fail = new Set<string>();
  const setItem = vi.fn((key: string, value: string) => {
    if (fail.has(key))
      throw new DOMException(`quota: ${key}`, 'QuotaExceededError');
    storage.set(key, value);
  });
  const source: StorageSource = {
    getItem: (key) => storage.get(key) ?? null,
    setItem,
    removeItem: (key) => {
      storage.delete(key);
    },
  };
  if (options?.corrupt) storage.set(storageKeys.main, '{broken');
  const adapter = createLocalStorageAdapter(() => {
    if (options?.unavailable) throw new DOMException('denied', 'SecurityError');
    return source;
  });
  let id = 0;
  const store = createStore({
    adapter,
    clock,
    newId: (prefix) => `${prefix}_${++id}`,
    lifecycle: null,
  });
  return { store, adapter, storage, fail, setItem };
}

afterEach(() => vi.useRealTimers());

describe('stage 1 data layer', () => {
  it('AT-DATA-04: resets Starter/Demo/Empty and cancels without writing', async () => {
    const { store, storage } = fixture();
    expect(store.getState().phase).toBe('booting');
    await store.start();
    const original = storage.get(storageKeys.main);
    expect(store.getState().data.projects).toHaveLength(3);
    expect((await store.resetTo('demo', '')).kind).toBe('cancelled');
    expect(storage.get(storageKeys.main)).toBe(original);
    expect(storage.has(storageKeys.backup)).toBe(false);
    for (const [mode, tasks, projects] of [
      ['demo', 12, 1],
      ['empty', 0, 0],
      ['starter', 0, 3],
    ] as const) {
      const before = store.getState().data;
      expect((await store.resetTo(mode, 'RESET')).kind).toBe('ok');
      expect(store.getState().data.tasks).toHaveLength(tasks);
      expect(store.getState().data.projects).toHaveLength(projects);
      expect(store.getState().data.orders).toHaveLength(0);
      if (mode === 'demo') {
        expect(storage.get(storageKeys.main)).toBe(original);
        expect(storage.has(storageKeys.backup)).toBe(false);
        store.exitDemo();
        continue;
      }
      expect(
        JSON.parse(storage.get(storageKeys.backup)!).envelope.data,
      ).toEqual(JSON.parse(JSON.stringify(before)));
    }
  });

  it('R-02: backup failure blocks main write and retains dirty memory', async () => {
    vi.useFakeTimers();
    const { store, storage, fail, setItem } = fixture();
    await store.start();
    const saved = storage.get(storageKeys.main);
    store.dispatch(createEntity('tasks', taskFields()));
    fail.add(storageKeys.backup);
    setItem.mockClear();
    expect(
      await store.replaceAll(incoming(), { confirmed: true }),
    ).toMatchObject({
      kind: 'failed',
      step: 'backup',
      failure: { kind: 'quota' },
    });
    expect(setItem.mock.calls.map(([key]) => key)).toEqual([
      storageKeys.backup,
    ]);
    await vi.advanceTimersByTimeAsync(500);
    expect(storage.get(storageKeys.main)).toBe(saved);
    expect(store.getState().data.tasks[0]?.title).toBe(task.title);
    expect(store.getState().persistence.error?.step).toBe('backup');
  });

  it('R-02: after backup succeeds, failed main write retains the old primary and dirty memory', async () => {
    vi.useFakeTimers();
    const { store, adapter, storage, fail } = fixture();
    await store.start();
    const oldMain = storage.get(storageKeys.main);
    const savedAt = store.getState().persistence.lastSavedAt;
    store.dispatch(createEntity('tasks', taskFields()));
    const data = store.getState().data;
    fail.add(storageKeys.main);
    expect(await store.resetTo('empty', 'RESET')).toMatchObject({
      kind: 'failed',
      step: 'main',
    });
    expect(storage.get(storageKeys.main)).toBe(oldMain);
    expect(store.getState().data).toBe(data);
    expect(store.getState().persistence.lastSavedAt).toBe(savedAt);
    expect(await adapter.readBackup()).toMatchObject({
      kind: 'ok',
      envelope: {
        data: { tasks: [expect.objectContaining({ title: task.title })] },
      },
    });
    await vi.advanceTimersByTimeAsync(500);
    expect(storage.get(storageKeys.main)).toBe(oldMain);
  });

  it('R-02: a task pending during import confirmation enters the backup, with no stale save after replacement', async () => {
    vi.useFakeTimers();
    const { store, adapter, storage, setItem } = fixture();
    await store.start();
    const preview = previewImport(JSON.stringify(incoming()));
    expect(preview.kind).toBe('ok');
    if (preview.kind !== 'ok') throw new Error('invalid fixture');
    store.dispatch(createEntity('tasks', taskFields()));
    await vi.advanceTimersByTimeAsync(200);
    setItem.mockClear();
    expect(
      (await store.replaceAll(preview.envelope, { confirmed: true })).kind,
    ).toBe('ok');
    expect(setItem.mock.calls.map(([key]) => key)).toEqual([
      storageKeys.backup,
      storageKeys.main,
    ]);
    expect(await adapter.readBackup()).toMatchObject({
      kind: 'ok',
      envelope: {
        data: { tasks: [expect.objectContaining({ title: task.title })] },
      },
    });
    const replaced = storage.get(storageKeys.main);
    await vi.advanceTimersByTimeAsync(1000);
    expect(storage.get(storageKeys.main)).toBe(replaced);
    expect(store.getState().data).toEqual(preview.envelope.data);
  });

  it('AT-DATA-02/03: export, reset, reject invalid replacement and import with unchanged data', async () => {
    const { store, storage } = fixture();
    await store.start();
    store.dispatch(createEntity('tasks', taskFields()));
    const expected = JSON.parse(JSON.stringify(store.getState().data));
    const exported = store.exportSnapshot('0.0.0');
    expect(exported?.filename).toMatch(/^northstar-export-\d{8}-\d{4}\.json$/);
    expect((await store.resetTo('empty', 'RESET')).kind).toBe('ok');
    const empty = storage.get(storageKeys.main);
    expect(
      (await store.replaceAll({ app: 'northstar' }, { confirmed: true })).kind,
    ).toBe('invalid');
    expect(storage.get(storageKeys.main)).toBe(empty);
    const preview = previewImport(exported!.text);
    expect(preview.kind).toBe('ok');
    if (preview.kind !== 'ok') throw new Error('invalid fixture');
    expect(
      (await store.replaceAll(preview.envelope, { confirmed: true })).kind,
    ).toBe('ok');
    expect(JSON.parse(storage.get(storageKeys.main)!).data).toEqual(expected);
  });

  it('R-02: failed corrupt quarantine protects original key and preserves valid backup', async () => {
    const { store, storage, adapter, fail, setItem } = fixture({
      corrupt: true,
    });
    await adapter.writeBackup({
      reason: 'import',
      at: date.toISOString(),
      envelope: incoming(),
    });
    const backup = storage.get(storageKeys.backup);
    fail.add(storageKeys.corrupt);
    await store.start();
    expect(store.getState().phase).toBe('recovery');
    expect(store.getState().recovery).toMatchObject({
      kind: 'corrupt',
      raw: '{broken',
      preserved: false,
      backupAvailable: true,
    });
    expect(store.recoveryDownload()?.text).toBe('{broken');
    setItem.mockClear();
    expect(await store.restoreBackup({ confirmed: true })).toMatchObject({
      kind: 'failed',
      step: 'quarantine',
    });
    expect(await store.resetTo('empty', 'RESET')).toMatchObject({
      kind: 'failed',
      step: 'quarantine',
    });
    expect(
      await store.replaceAll(incoming(), { confirmed: true }),
    ).toMatchObject({ kind: 'failed', step: 'quarantine' });
    expect(
      setItem.mock.calls.every(([key]) => key === storageKeys.corrupt),
    ).toBe(true);
    expect(storage.get(storageKeys.main)).toBe('{broken');
    expect(storage.get(storageKeys.backup)).toBe(backup);
    fail.delete(storageKeys.corrupt);
    expect((await store.restoreBackup({ confirmed: true })).kind).toBe('ok');
    expect(storage.get(storageKeys.corrupt)).toBe('{broken');
    expect(storage.get(storageKeys.backup)).toBe(backup);
    expect(store.getState().data.tasks).toHaveLength(12);
  });

  it('AT-ERR-01: quota failure during a normal save keeps memory and the last durable timestamp', async () => {
    const { store, storage, fail } = fixture();
    await store.start();
    const lastSavedAt = store.getState().persistence.lastSavedAt;
    const saved = storage.get(storageKeys.main);
    fail.add(storageKeys.main);
    store.dispatch(createEntity('tasks', taskFields()));
    expect((await store.flush())?.kind).toBe('quota');
    expect(store.getState().persistence).toMatchObject({
      lastSavedAt,
      error: { step: 'save', failure: { kind: 'quota' } },
    });
    expect(store.getState().data.tasks).toHaveLength(1);
    expect(storage.get(storageKeys.main)).toBe(saved);
    fail.clear();
    expect((await store.flush())?.kind).toBe('ok');
    expect(store.getState().persistence.error).toBeUndefined();
  });

  it('AT-ERR-05: unavailable storage leaves working in-memory edits and a persistent warning', async () => {
    const { store, storage } = fixture({ unavailable: true });
    await store.start();
    expect(store.getState().phase).toBe('ready');
    expect(store.getState().persistence).toMatchObject({
      mode: 'memory',
      error: { failure: { kind: 'unavailable' } },
    });
    store.dispatch(createEntity('tasks', taskFields()));
    expect((await store.flush())?.kind).toBe('ok');
    expect(store.getState().data.tasks).toHaveLength(1);
    expect(store.getState().persistence.lastSavedAt).toBeUndefined();
    expect(store.getState().persistence.error?.failure.kind).toBe(
      'unavailable',
    );
    expect(storage.size).toBe(0);
  });

  it('AT-DATA-05: capacity warning exposes an export and allows cancellation before any replacement', async () => {
    const { store, storage, setItem } = fixture();
    await store.start();
    storage.set(storageKeys.corrupt, 'x'.repeat(STORAGE_BUDGET * 0.41));
    const saved = storage.get(storageKeys.main);
    setItem.mockClear();
    const result = await store.resetTo('empty', 'RESET');
    expect(result.kind).toBe('capacity');
    if (result.kind !== 'capacity' || !result.export)
      throw new Error('missing warning or export');
    expect(result.usage.nearLimit).toBe(true);
    expect(previewImport(result.export.text).kind).toBe('ok');
    expect(await store.resetTo('empty', '')).toMatchObject({
      kind: 'cancelled',
    });
    expect(setItem).not.toHaveBeenCalled();
    expect(storage.get(storageKeys.main)).toBe(saved);
    expect((await store.resetTo('empty', 'RESET', true)).kind).toBe('ok');
  });

  it('CRUD rejects invalid records while undo restores relationships without reverting later edits', async () => {
    vi.useFakeTimers();
    const { store } = fixture();
    await store.start();
    expect((await store.replaceAll(incoming(), { confirmed: true })).kind).toBe(
      'ok',
    );
    const old = store.getState().data;
    expect(
      store.dispatch(
        createEntity('tasks', { ...taskFields(), courseId: 'absent' }),
      ).kind,
    ).toBe('invalid');
    expect(store.dispatch(updateSettings({ examLeadDays: 0 })).kind).toBe(
      'invalid',
    );
    expect(store.getState().data).toBe(old);

    expect(store.dispatch(removeEntity('courses', 'course_demo_0')).kind).toBe(
      'ok',
    );
    expect(store.getState().data.knowledgePoints).toHaveLength(4);
    expect(store.getState().data.mistakes).toHaveLength(2);
    expect(store.getState().data.tasks[0]?.courseId).toBeNull();
    expect(
      store.dispatch(updateEntity('tasks', 'task_demo_0', { title: '新标题' }))
        .kind,
    ).toBe('ok');
    expect(store.undo().kind).toBe('ok');
    expect(store.getState().data.tasks[0]).toMatchObject({
      title: '新标题',
      courseId: 'course_demo_0',
    });
    expect(store.getState().data.knowledgePoints).toHaveLength(6);
    expect(store.getState().data.mistakes).toHaveLength(3);

    expect(store.dispatch(removeEntity('courses', 'course_demo_0')).kind).toBe(
      'ok',
    );
    await vi.advanceTimersByTimeAsync(8000);
    expect(store.getState().undo).toBeUndefined();
    expect(store.undo().kind).toBe('unavailable');
  });
});

describe('scheduling, recovery and concurrency', () => {
  it('R-02: waits for in-flight save, rejects concurrent mutations and backs up the newest edit', async () => {
    vi.useFakeTimers();
    const { adapter, storage, setItem, store: unused } = fixture();
    unused.dispose();
    let release: (() => void) | undefined;
    let holdNextSave = false;
    const asyncAdapter: typeof adapter = {
      ...adapter,
      saveSync: undefined,
      async save(envelope) {
        if (holdNextSave) {
          holdNextSave = false;
          await new Promise<void>((resolve) => {
            release = resolve;
          });
        }
        return adapter.save(envelope);
      },
    };
    const store = createStore({
      adapter: asyncAdapter,
      clock,
      lifecycle: null,
    });
    await store.start();
    const created = store.dispatch(createEntity('tasks', taskFields()));
    if (created.kind !== 'ok') throw Error('create failed');
    const taskId = created.data.tasks[0]!.id;

    holdNextSave = true;
    const flushing = store.flush();
    store.dispatch(updateEntity('tasks', taskId, { title: '等待中的编辑' }));
    setItem.mockClear();
    const replacing = store.resetTo('empty', 'RESET');
    expect(store.getState().persistence.replacing).toBe(true);
    expect((await store.replaceAll(incoming(), { confirmed: true })).kind).toBe(
      'busy',
    );
    expect(
      store.dispatch(updateEntity('tasks', taskId, { title: '期间不应允许' }))
        .kind,
    ).toBe('busy');
    await vi.advanceTimersByTimeAsync(500);
    expect(setItem).not.toHaveBeenCalled();
    expect(release).toBeTypeOf('function');
    release!();

    expect((await flushing)?.kind).toBe('ok');
    expect((await replacing).kind).toBe('ok');
    expect(setItem.mock.calls.map(([key]) => key)).toEqual([
      storageKeys.main,
      storageKeys.backup,
      storageKeys.main,
    ]);
    expect(await adapter.readBackup()).toMatchObject({
      kind: 'ok',
      envelope: {
        data: { tasks: [expect.objectContaining({ title: '等待中的编辑' })] },
      },
    });
    const main = storage.get(storageKeys.main);
    await vi.advanceTimersByTimeAsync(1000);
    expect(storage.get(storageKeys.main)).toBe(main);
    expect(store.getState().data.tasks).toEqual([]);
    store.dispose();
  });

  it('AT-EDGE-10: debounces 20 immediate changes and synchronously flushes at pagehide', async () => {
    vi.useFakeTimers();
    const { adapter, storage, setItem } = fixture();
    const store = createStore({
      adapter,
      clock,
      lifecycle: { document, window },
    });
    await store.start();
    setItem.mockClear();
    const created = store.dispatch(createEntity('tasks', taskFields()));
    if (created.kind !== 'ok') throw Error('create failed');
    const id = created.data.tasks[0]!.id;
    for (let index = 0; index < 20; index += 1) {
      store.dispatch(updateEntity('tasks', id, { title: `任务 ${index}` }));
    }
    await vi.advanceTimersByTimeAsync(249);
    expect(setItem).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('pagehide'));
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(JSON.parse(storage.get(storageKeys.main)!).data.tasks[0].title).toBe(
      '任务 19',
    );
    await vi.advanceTimersByTimeAsync(500);
    expect(setItem).toHaveBeenCalledTimes(1);

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    store.dispatch(updateEntity('tasks', id, { title: '切换标签时保存' }));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(JSON.parse(storage.get(storageKeys.main)!).data.tasks[0].title).toBe(
      '切换标签时保存',
    );
    vi.restoreAllMocks();
    store.dispose();
  });

  it('flushes the debounce deadline and marks the latest revision durable', async () => {
    vi.useFakeTimers();
    const { adapter, storage, setItem } = fixture();
    let now = date;
    const store = createStore({ adapter, lifecycle: null, clock: () => now });
    await store.start();
    const oldTimestamp = store.getState().persistence.lastSavedAt;
    setItem.mockClear();
    store.dispatch(createEntity('tasks', taskFields()));
    now = new Date('2026-12-02T04:01:00Z');
    await vi.advanceTimersByTimeAsync(249);
    expect(setItem).not.toHaveBeenCalled();
    expect(store.getState().persistence.lastSavedAt).toBe(oldTimestamp);
    await vi.advanceTimersByTimeAsync(1);
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(JSON.parse(storage.get(storageKeys.main)!).savedAt).toBe(
      now.toISOString(),
    );
    expect(store.getState().persistence).toMatchObject({
      pending: false,
      lastSavedAt: now.toISOString(),
    });
    store.dispose();
  });

  it('migration waits for explicit confirmation and backs up source before touching main', async () => {
    const { adapter, storage, setItem } = fixture();
    const migrated = incoming();
    const source = { ...migrated, schemaVersion: 0, data: { previous: true } };
    const load = vi.fn(async () => ({
      kind: 'ok' as const,
      envelope: migrated,
      warnings: [],
      migrationSource: source,
    }));
    const backup = vi
      .fn<typeof adapter.writeBackup>()
      .mockResolvedValue({ kind: 'quota', reason: 'full' });
    const store = createStore({
      adapter: { ...adapter, load, writeBackup: backup },
      clock,
      lifecycle: null,
    });
    const starting = store.start();
    expect(store.start()).toBe(starting);
    await starting;
    expect(store.getState().recovery?.kind).toBe('migration');
    expect(load).toHaveBeenCalledTimes(1);
    expect((await store.confirmMigration({ confirmed: false })).kind).toBe(
      'cancelled',
    );
    expect(backup).not.toHaveBeenCalled();

    expect(await store.confirmMigration({ confirmed: true })).toMatchObject({
      kind: 'failed',
      step: 'backup',
    });
    expect(backup).toHaveBeenCalledWith({
      reason: 'migration',
      at: date.toISOString(),
      envelope: source,
    });
    expect(setItem).not.toHaveBeenCalled();

    backup.mockResolvedValue({ kind: 'ok' });
    expect((await store.confirmMigration({ confirmed: true })).kind).toBe('ok');
    expect(setItem.mock.calls.map(([key]) => key)).toEqual([storageKeys.main]);
    expect(JSON.parse(storage.get(storageKeys.main)!).schemaVersion).toBe(1);
    expect(store.getState().phase).toBe('ready');
  });

  it('quarantines broken input, keeps the primary during boot, and restores from a valid backup', async () => {
    const { adapter, storage, store } = fixture({ corrupt: true });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    await store.start();
    expect(listener).toHaveBeenCalled();
    unsubscribe();
    const calls = listener.mock.calls.length;
    expect(storage.get(storageKeys.main)).toBe('{broken');
    expect(storage.get(storageKeys.corrupt)).toBe('{broken');
    expect((await store.restoreBackup({ confirmed: true })).kind).toBe(
      'invalid',
    );
    await adapter.writeBackup({
      reason: 'reset',
      at: date.toISOString(),
      envelope: incoming(),
    });
    expect((await store.restoreBackup({ confirmed: true })).kind).toBe('ok');
    expect(listener).toHaveBeenCalledTimes(calls);
    expect(store.getState().phase).toBe('ready');
  });
});

describe('generic collection commands', () => {
  it('cascades project milestones, detaches retained tasks and outcomes, and can remove linked tasks explicitly', async () => {
    const { store } = fixture();
    await store.start();
    await store.replaceAll(incoming(), { confirmed: true });
    const project = store.getState().data.projects[0]!;
    const linked = store
      .getState()
      .data.tasks.find((item) => item.projectId === project.id)!;
    expect(store.dispatch(removeEntity('projects', project.id)).kind).toBe(
      'ok',
    );
    expect(store.getState().data.milestones).toHaveLength(0);
    expect(
      store.getState().data.tasks.find((item) => item.id === linked.id)
        ?.projectId,
    ).toBeNull();
    expect(store.getState().data.outcomes).toHaveLength(2);
    expect(store.getState().data.outcomes[0]?.projectId).toBeNull();
    expect(store.undo().kind).toBe('ok');
    expect(store.getState().data.milestones).toHaveLength(2);
    expect(
      store.dispatch(
        removeEntity('projects', project.id, { removeLinkedTasks: true }),
      ).kind,
    ).toBe('ok');
    expect(
      store.getState().data.tasks.some((item) => item.id === linked.id),
    ).toBe(false);
    store.dispose();
  });

  it('marks edited seed requirements user-origin and refuses deletion that would orphan skill history', async () => {
    const { store } = fixture();
    await store.start();
    const role = store.getState().data.roles[0]!;
    const first = role.requirements[0]!;
    const changed = { ...first, requiredLevel: 4 };
    expect(
      store.dispatch(
        updateEntity('roles', role.id, {
          requirements: [changed, ...role.requirements.slice(1)],
        }),
      ).kind,
    ).toBe('ok');
    expect(store.getState().data.roles[0]?.requirements[0]?.origin).toBe(
      'user',
    );
    expect(store.getState().data.roles[0]?.requirements[1]?.origin).toBe(
      'seed',
    );
    expect(
      store.dispatch(
        createEntity('skillChanges', {
          skillId: first.skillId,
          date: '2026-12-02',
          from: null,
          to: 2,
        }),
      ).kind,
    ).toBe('ok');
    const before = store.getState().data;
    expect(store.dispatch(removeEntity('skills', first.skillId))).toMatchObject(
      {
        kind: 'invalid',
        issues: [expect.objectContaining({ path: 'skillChanges[0].skillId' })],
      },
    );
    expect(store.getState().data).toBe(before);
    expect(store.dispatch(removeEntity('skills', 'missing')).kind).toBe(
      'invalid',
    );
    store.dispose();
  });

  it('refuses undo when a detached reference was edited again', async () => {
    const { store } = fixture();
    await store.start();
    await store.replaceAll(incoming(), { confirmed: true });
    const [oldCourse, nextCourse] = store.getState().data.courses;
    const task = store.getState().data.tasks[0]!;
    expect(store.dispatch(removeEntity('courses', oldCourse!.id)).kind).toBe(
      'ok',
    );
    expect(
      store.dispatch(
        updateEntity('tasks', task.id, { courseId: nextCourse!.id }),
      ).kind,
    ).toBe('ok');
    const before = store.getState().data;
    expect(store.undo()).toMatchObject({
      kind: 'invalid',
      issues: [expect.objectContaining({ path: 'undo' })],
    });
    expect(store.getState().data).toBe(before);
    store.dispose();
  });
});
