import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../src/store/store.ts';
import { createLocalStorageAdapter } from '../../src/data/storage/localStorageAdapter.ts';
import { storageKeys } from '../../src/data/storage/keys.ts';
import { createEntity } from '../../src/store/commands/index.ts';
const clock = () => new Date('2026-12-02T04:00:00Z');
const task = (title: string) =>
  createEntity('tasks', {
    title,
    kind: 'general',
    priority: 2,
    status: 'todo',
    skillIds: [],
  });
function setup() {
  const raw = new Map<string, string>();
  const make = () =>
    createStore({
      clock,
      lifecycle: null,
      adapter: createLocalStorageAdapter(() => ({
        getItem: (k) => raw.get(k) ?? null,
        setItem: (k, v) => raw.set(k, v),
        removeItem: (k) => raw.delete(k),
      })),
    });
  return { raw, a: make(), b: make() };
}
test('same timestamp: stale export and edit preserve the first writer', async () => {
  const { a, b, raw } = setup();
  await a.start();
  await b.start();
  a.dispatch(task('first'));
  await a.flush();
  const saved = raw.get(storageKeys.main);
  assert.ok(b.exportSnapshot());
  assert.equal(raw.get(storageKeys.main), saved);
  b.dispatch(task('second'));
  assert.equal((await b.flush())?.kind, 'conflict');
  assert.equal(raw.get(storageKeys.main), saved);
  assert.ok(b.getState().persistence.stale);
  await b.reloadLatest();
  assert.equal(b.getState().data.tasks[0]?.title, 'first');
  a.dispose();
  b.dispose();
});
test('demo leaves one personal task and backup untouched, normal restore works', async () => {
  const { a, raw } = setup();
  await a.start();
  await a.resetTo('empty', 'RESET');
  a.dispatch(task('personal'));
  await a.flush();
  const before = new Map(raw);
  a.enterDemo();
  a.dispatch(task('sandbox'));
  await a.flush();
  a.exitDemo();
  assert.deepEqual(raw, before);
  assert.equal(a.getState().data.tasks.length, 1);
  assert.equal((await a.restoreBackup({ confirmed: true })).kind, 'ok');
  assert.equal(a.getState().data.tasks.length, 0);
  a.dispose();
});
