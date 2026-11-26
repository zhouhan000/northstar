import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '@/data/storage';
import { useStore, useToday } from './hooks';
import { createStore } from './store';
import { createEntity } from './commands';

afterEach(() => vi.useRealTimers());

it('reads store snapshots through the React subscription and reports explicit memory mode', async () => {
  const store = createStore({
    adapter: createMemoryAdapter(),
    lifecycle: null,
  });
  const rendered = renderHook(() =>
    useStore(store, (state) => [state.phase, state.data.tasks.length]),
  );
  expect(rendered.result.current).toEqual(['booting', 0]);
  await act(async () => {
    await store.start();
  });
  expect(rendered.result.current).toEqual(['ready', 0]);
  act(() => {
    store.dispatch(
      createEntity('tasks', {
        kind: 'general',
        priority: 2,
        title: '记录',
        status: 'todo',
        skillIds: [],
      }),
    );
  });
  expect(rendered.result.current).toEqual(['ready', 1]);
  expect(store.getState().persistence).toMatchObject({ mode: 'memory' });
  expect(store.getState().persistence.lastSavedAt).toBeUndefined();
  rendered.unmount();
  store.dispose();
});

it('refreshes the local calendar day at midnight and on visibility changes', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-01T15:59:59Z'));
  const rendered = renderHook(() => useToday('Asia/Shanghai'));
  expect(rendered.result.current).toBe('2026-12-01');
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  expect(rendered.result.current).toBe('2026-12-02');
  vi.setSystemTime(new Date('2026-12-02T16:30:00Z'));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(rendered.result.current).toBe('2026-12-03');
  rendered.unmount();
});
